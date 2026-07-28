# Maw3ady — Backup & Recovery

> Data backup strategy, disaster recovery, and business continuity planning.

---

## Backup Philosophy

Three principles:

1. **The 3-2-1 rule:** 3 copies of data, 2 different media types, 1 off-site
2. **Test restores regularly** — untested backups are wishes, not backups
3. **Automate everything** — manual processes fail when you need them most

---

## What Needs Backing Up

| Data | Storage | Criticality | RPO | RTO |
|---|---|---|---|---|
| Database (Postgres) | Supabase | **Critical** | 1 hour | 4 hours |
| File storage (photos, receipts) | Supabase Storage | High | 24 hours | 24 hours |
| Application code | GitHub | Medium | N/A | 1 hour |
| Environment secrets | 1Password vault | **Critical** | N/A | 1 hour |
| Email templates, content | Code repo | Low | N/A | 1 hour |

**RPO (Recovery Point Objective):** maximum acceptable data loss
**RTO (Recovery Time Objective):** maximum acceptable downtime

---

## 1. Database Backups

### Supabase Native Backups

Supabase Pro provides:
- **Daily backups** retained for 7 days
- **Point-in-Time Recovery (PITR)** within those 7 days (can restore to any second)
- Backups stored separately from production database

This is the primary backup layer. **Verify in Supabase dashboard that automated backups are enabled.**

### Additional Off-Site Backups

Don't rely solely on Supabase. Add independent backups:

```bash
#!/bin/bash
# scripts/backup-database.sh
# Run weekly via cron or GitHub Actions

DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="maw3ady_backup_${DATE}.dump"

# Dump database
PGPASSWORD=$DB_PASSWORD pg_dump \
  -h db.xxxxx.supabase.co \
  -U postgres \
  -d postgres \
  -F c \
  -f /tmp/$BACKUP_FILE

# Encrypt before uploading
gpg --symmetric --cipher-algo AES256 \
  --passphrase-file /secrets/backup-passphrase \
  /tmp/$BACKUP_FILE

# Upload to S3 (or Backblaze B2 / DigitalOcean Spaces)
aws s3 cp /tmp/${BACKUP_FILE}.gpg \
  s3://maw3ady-backups/database/weekly/${BACKUP_FILE}.gpg

# Clean up local files
rm /tmp/$BACKUP_FILE /tmp/${BACKUP_FILE}.gpg

echo "Backup completed: $BACKUP_FILE"
```

### Backup Schedule

| Type | Frequency | Retention | Location |
|---|---|---|---|
| Supabase daily | Daily | 7 days | Supabase |
| Supabase PITR | Continuous | 7 days | Supabase |
| Weekly off-site | Weekly | 12 weeks | S3/B2 |
| Monthly archive | Monthly | 12 months | S3/B2 Glacier |
| Yearly archive | Yearly | 7 years | S3 Glacier Deep Archive |

### GitHub Action for Weekly Backups

```yaml
# .github/workflows/database-backup.yml
name: Database Backup

on:
  schedule:
    - cron: '0 3 * * 0' # Sundays at 3 AM UTC
  workflow_dispatch:

jobs:
  backup:
    runs-on: ubuntu-latest
    steps:
      - name: Install PostgreSQL client
        run: |
          sudo apt-get update
          sudo apt-get install -y postgresql-client
      
      - name: Dump database
        env:
          DB_HOST: ${{ secrets.PROD_DB_HOST }}
          DB_USER: ${{ secrets.PROD_DB_USER }}
          PGPASSWORD: ${{ secrets.PROD_DB_PASSWORD }}
        run: |
          DATE=$(date +%Y%m%d_%H%M%S)
          pg_dump -h $DB_HOST -U $DB_USER -d postgres -F c -f /tmp/backup_${DATE}.dump
          echo "BACKUP_FILE=backup_${DATE}.dump" >> $GITHUB_ENV
      
      - name: Configure AWS
        uses: aws-actions/configure-aws-credentials@v4
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: eu-central-1
      
      - name: Upload to S3
        run: aws s3 cp /tmp/${{ env.BACKUP_FILE }} s3://maw3ady-backups/database/weekly/
      
      - name: Notify on failure
        if: failure()
        uses: 8398a7/action-slack@v3
        with:
          status: ${{ job.status }}
          webhook_url: ${{ secrets.SLACK_WEBHOOK }}
```

### Encryption

All backups encrypted at rest:
- S3 server-side encryption (SSE-S3 or SSE-KMS)
- Optional: client-side encryption with GPG before upload
- Backup passphrase stored in 1Password (NOT in code or env vars)

### Backup Verification

Test restores quarterly:

```bash
#!/bin/bash
# scripts/test-restore.sh
# Restores a recent backup to a separate Supabase project to verify integrity

# Download latest backup
aws s3 cp s3://maw3ady-backups/database/weekly/latest.dump.gpg /tmp/

# Decrypt
gpg --decrypt --passphrase-file /secrets/backup-passphrase \
  /tmp/latest.dump.gpg > /tmp/latest.dump

# Restore to test project
pg_restore -h db.test-restore.supabase.co \
  -U postgres -d postgres \
  --clean --if-exists \
  /tmp/latest.dump

# Run smoke tests
psql -h db.test-restore.supabase.co -U postgres -d postgres -c "
  select count(*) as shop_count from shops;
  select count(*) as appointment_count from appointments;
  select count(*) as customer_count from customers;
"

echo "Restore test complete. Verify counts match expected values."
```

---

## 2. Storage Backups

Photos and receipts in Supabase Storage need separate backup.

### Weekly Sync to S3

```bash
#!/bin/bash
# scripts/backup-storage.sh

# Sync each bucket
BUCKETS=("shop-photos" "staff-photos" "service-photos" "addon-photos" "customer-avatars" "deposit-receipts" "verification-documents")

for bucket in "${BUCKETS[@]}"; do
  echo "Backing up bucket: $bucket"
  
  # Download from Supabase Storage
  # (Use Supabase Management API or direct S3 access)
  
  # Upload to backup S3
  aws s3 sync \
    s3://supabase-${PROJECT_REF}/storage/${bucket} \
    s3://maw3ady-backups/storage/${bucket}/$(date +%Y%m%d)/ \
    --storage-class STANDARD_IA
done
```

### Lifecycle Policy

Backup S3 bucket has lifecycle rules:
- Standard storage: 0-30 days
- Standard-IA: 30-90 days
- Glacier: 90+ days
- Delete: 7 years (for compliance and storage cost)

### Sensitive File Handling

`deposit-receipts` and `verification-documents` are **private** and contain PII. Their backups must:
- Live in a separate, more-restricted S3 bucket
- Use SSE-KMS encryption with a customer-managed key
- Limit access to founder-level only
- Audit access logs

---

## 3. Code & Configuration Backups

### Code

GitHub is the primary backup for code:
- Multiple developers have local clones (when team grows)
- GitHub itself has redundancy
- Optional: mirror to GitLab or Bitbucket for additional redundancy

For a solo founder, ensure:
- 2FA enabled on GitHub
- Personal backup of repos to external drive monthly
- `git bundle create maw3ady.bundle --all` then store on encrypted drive

### Secrets and Credentials

**Primary:** 1Password (or Bitwarden) team vault.

**Backup:** Encrypted file on personal external drive, updated quarterly.

```bash
# Export 1Password vault (requires CLI)
op document get "Maw3ady Production Secrets" --output secrets-backup.json

# Encrypt
gpg --symmetric --cipher-algo AES256 secrets-backup.json

# Store on encrypted external drive
mv secrets-backup.json.gpg /Volumes/EncryptedBackup/
```

### Configuration

All configuration in code (vercel.json, supabase config, GitHub workflows) — backed up via GitHub.

For Vercel project settings:
- Export environment variables list manually quarterly
- Document any non-default settings in a private repo

---

## 4. Disaster Recovery Plan

### Disaster Scenarios

**Scenario 1: Supabase project deleted (worst case)**
- RPO: up to 7 days (PITR no longer accessible)
- RTO: 8-24 hours

Recovery:
1. Create new Supabase project (same region)
2. Restore most recent off-site backup
3. Update environment variables in Vercel
4. Test thoroughly on temporary domain
5. Switch DNS / domain back
6. Communicate to users

**Scenario 2: Database corruption**
- RPO: 1 hour (PITR)
- RTO: 1-4 hours

Recovery:
1. Use Supabase PITR to restore to point before corruption
2. Verify data integrity
3. Resume normal operations

**Scenario 3: Accidental data deletion**
- RPO: depends on when noticed
- RTO: 1-2 hours

Recovery:
1. Identify exactly what was deleted and when
2. Use PITR to restore specific tables to a backup
3. Reconcile with current data
4. Communicate to affected users if needed

**Scenario 4: Vercel deployment broken**
- RPO: N/A (no data loss)
- RTO: 5 minutes

Recovery:
1. Vercel dashboard → Deployments
2. Find last working deployment
3. "Promote to Production"

**Scenario 5: Compromised credentials**
- RPO: N/A
- RTO: 1-4 hours

Recovery:
1. Immediately rotate all credentials
2. Force-logout all users (clear refresh tokens)
3. Audit logs for unauthorized access
4. If user data accessed: notify users within 72 hours (GDPR)

### Recovery Procedures Documentation

Maintain a private runbook in a separate repo:

```
maw3ady-runbook/
├── README.md                    # Overview, who has access
├── disaster-recovery.md         # Full DR procedures
├── credentials-rotation.md      # Step-by-step
├── data-restore.md              # How to restore from backups
├── communication-templates.md   # User-facing comms
└── post-incident-checklist.md   # After any major incident
```

Keep this updated. Review quarterly.

---

## 5. Business Continuity

### Single Founder Risk

As a solo founder, the biggest risk is **you being unable to operate** (illness, emergency).

Mitigations:

1. **Document everything.** This entire documentation set serves this purpose. A capable developer should be able to take over Maw3ady with these docs.

2. **Trusted person with emergency access.**
   - Give a trusted family member or business partner access to:
     - 1Password vault (emergency access feature)
     - GitHub repo access
     - Vercel team access
     - Supabase team access
   - Document what they should do if you're unreachable for > 7 days

3. **Emergency contact procedures:**
   - Pre-written email/social media announcement for extended absences
   - Customer support email auto-responder template
   - Plan to pause new shop signups while continuing existing service

### Founder Succession (Long-Term)

If Maw3ady grows beyond solo viability:
- Hire CTO when revenue supports it
- Document hiring criteria for technical roles
- Maintain comprehensive documentation as part of company culture

---

## 6. Compliance and Legal Backups

### GDPR Data Export Requests

Users have the right to export their data. Build this into the product:

```typescript
// app/api/account/export-data/route.ts
export async function GET(request: NextRequest) {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return unauthorized();
  
  // Gather all user data
  const userData = {
    profile: await getProfile(user.id),
    customer_record: await getCustomerRecord(user.id),
    appointments: await getAppointmentHistory(user.id),
    reviews: await getReviews(user.id),
    notifications: await getNotificationHistory(user.id),
  };
  
  // Return as JSON download
  return new NextResponse(JSON.stringify(userData, null, 2), {
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="maw3ady-data-${user.id}.json"`,
    },
  });
}
```

### Right to Deletion

Account deletion (covered in `06_Auth_Configuration.md`):
- 30-day grace period
- Anonymize records that have FK dependencies (appointments)
- Hard delete auth.users after grace period
- Receipt for user (audit log entry)

### Audit Trail Retention

The `audit_log` table is append-only and retained for 2 years. Critical for:
- Compliance audits
- Disputing claims
- Investigating incidents

Archive logs older than 2 years to cold storage (S3 Glacier).

---

## 7. Cost of Backups

### Phase 1 Estimates

| Item | Monthly Cost |
|---|---|
| Supabase Pro (includes backups) | $25 (already counted) |
| S3 Standard storage (~10 GB) | $0.25 |
| S3 Standard-IA (~50 GB) | $0.60 |
| S3 Glacier (~200 GB) | $0.80 |
| S3 requests (uploads + restores) | $1-5 |
| Backup encryption (KMS) | $1 |
| GitHub Actions minutes for backups | Free tier |
| **Total** | **~$5/month** |

Grows roughly linearly with data volume. Budget $20-50/month at scale.

### When to Upgrade

Triggers to revisit backup strategy:
- Database > 50 GB
- Receipts/photos > 500 GB
- > 10,000 active shops
- Compliance audit requirement
- Funding round / investor due diligence

---

## 8. Restore Time Estimates

### Per Recovery Type

| Scenario | Estimated Time |
|---|---|
| Vercel rollback | 1-5 minutes |
| PITR restore (within 7 days) | 30 minutes |
| Full database restore from off-site | 2-4 hours |
| Storage bucket restore | 4-24 hours (depends on size) |
| Full DR rebuild | 8-24 hours |

### Bottlenecks

The slowest part of recovery is usually:
1. Identifying what went wrong
2. Communication with users
3. Verifying data integrity after restore
4. DNS propagation (if switching domains)

Practice these. Time them. Make them faster.

---

## 9. Backup Monitoring

### Verification Checks

Automated daily checks:
- Did last night's Supabase backup complete?
- Did the weekly off-site backup complete and have non-zero size?
- Are storage bucket backups current?

Alert on:
- Backup failure
- Backup size dropped > 20% (data deleted?)
- Backup size grew > 50% (data anomaly?)

```yaml
# Monthly health check
- name: Backup Health Check
  run: |
    # List backups, check ages and sizes
    aws s3 ls s3://maw3ady-backups/database/weekly/ \
      --recursive --human-readable
    
    # Verify most recent is < 8 days old
    # Verify size is within expected range
```

---

## 10. Backup Best Practices

**Test, test, test.** Untested backups are fiction. Quarterly restore drills.

**Encrypt everything.** All backups should be encrypted at rest.

**Multiple locations.** Don't rely on single cloud provider for backups.

**Immutable backups.** Once written, backups should be impossible to modify (prevents ransomware).

**Document recovery procedures.** During an incident is not the time to figure out how to restore.

**Practice incident response.** Run drills. Even solo, walk through scenarios.

**Keep credentials backed up.** Locked out of 1Password = locked out of everything.

**Review backup policy yearly.** Data grows, threats evolve.

---

## 11. Specific Recovery Scenarios

### "I accidentally dropped a production table"

1. **Don't panic.** Don't make it worse.
2. Open Supabase dashboard → Database → Backups
3. Use PITR to restore to seconds before the drop
4. Verify other recent changes are intact (PITR is point-in-time, not table-level)
5. If other changes need preservation:
   - Restore to a separate database
   - Copy the dropped table back
   - Apply to production

### "Our shop owner is asking to recover data deleted by them"

1. Check the audit log for what was deleted and when
2. Check if it's soft-deleted (most tables support this)
3. If soft-deleted, restore by clearing `deleted_at`
4. If hard-deleted, restore from PITR
5. Charge for restore service if outside SLA (deters frivolous requests)

### "Customer claims they were billed for a service they didn't book"

1. Pull audit log for the appointment ID
2. Check Whish webhook history
3. Check user's IP/device fingerprint
4. If legitimately erroneous, refund via admin tools
5. Document in case it's a pattern (fraud signal)

### "Verification documents were leaked"

1. Immediate: rotate storage bucket signed URL keys
2. Force re-upload of all verification docs (security best practice)
3. Audit access logs to identify breach scope
4. Notify affected shops within 72 hours
5. File breach report with relevant authorities
6. Post-mortem and security audit

---

## 12. Verification Checklist

Quarterly review:

- [ ] Supabase backups verified working (check dashboard)
- [ ] Weekly off-site backups completing successfully
- [ ] Storage backups completing successfully
- [ ] Test restore performed within last 90 days
- [ ] Recovery runbook updated and reviewed
- [ ] Emergency contact has up-to-date access
- [ ] All credentials in 1Password
- [ ] Encrypted backup of 1Password vault
- [ ] DNS records documented
- [ ] All required environment variables documented
- [ ] Backup costs reviewed (not exceeding budget)
- [ ] Backup retention policies enforced

---

## 13. Key Takeaways

**Backups exist to be used.** Test them, or they don't really exist.

**Documentation IS a backup.** This documentation set is your business continuity plan if something happens to you.

**Layered protection.** No single point of failure for any critical data.

**Automate the boring stuff.** Manual backups will be forgotten eventually.

**Encryption is non-negotiable.** Especially for PII.

**Quarterly review is realistic.** Monthly is too often, yearly is too rare.
