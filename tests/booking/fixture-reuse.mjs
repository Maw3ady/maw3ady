import assert from "node:assert/strict";
import { createBookingGeography, openFixtures } from "./database.mjs";

export async function run({ connect }) {
  const h = await openFixtures({ connect });
  const read = async () =>
    (
      await h.db.query(
        "select to_jsonb(t) value from public.geography_localities t order by id",
      )
    ).rows;
  try {
    const before = await read();
    const first = await h.fixture(() => createBookingGeography(h.db));
    const second = await h.fixture(() => createBookingGeography(h.db));
    assert.notEqual(first.citySlug, second.citySlug);
    assert.notEqual(first.catalog, second.catalog);
    const after = await read();
    assert.deepEqual(
      after.filter(
        ({ value }) => ![first.city, second.city].includes(value.id),
      ),
      before,
    );
    for (const created of [first, second]) {
      const row = after.find(({ value }) => value.id === created.city)?.value;
      assert.equal(row?.city_slug, created.citySlug);
      assert.equal(row?.catalog_version, created.catalog);
      assert.equal(row?.active, true);
      assert.equal(
        (
          await h.db.query("select maw3ady_private.valid_shop_slug($1) valid", [
            created.citySlug,
          ])
        ).rows[0].valid,
        true,
      );
    }
    return [
      "successive booking fixture attempts create independent valid localities on one retained target and preserve every previous locality exactly",
    ];
  } finally {
    await h.close();
  }
}
