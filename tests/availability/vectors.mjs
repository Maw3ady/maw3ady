// Expected UTC starts/witnesses are literal contract examples, never generated
// with the implementation's resolver. Full-day expected grids use a separately
// specified real UTC envelope and arithmetic only.
export const A = "10000000-0000-4000-8000-000000000001",
  B = "10000000-0000-4000-8000-000000000002";
export function week(entries = {}, staff = false) {
  return Array.from({ length: 7 }, (_, weekday) => ({
    weekday,
    state: entries[weekday]?.length
      ? staff
        ? "working"
        : "open"
      : "unconfigured",
    intervals: (entries[weekday] ?? []).map(([start, end]) => ({ start, end })),
  }));
}
export const person = (id, days, time_off = []) => ({
  staff_id: id,
  name: id === A ? "Fictional A" : "Fictional B",
  display_order: id === A ? 0 : 1,
  days: week(days, true),
  time_off,
});
export const period = (starts_at, ends_at) => ({ starts_at, ends_at });
export const ordinary = "2026-11-02";
export const vectors = [
  {
    name: "E1 intersection subtraction trailing buffer",
    date: ordinary,
    d: 30,
    b: 15,
    shop: { 1: [["09:00", "12:00"]] },
    people: [
      person(A, {
        1: [
          ["09:00", "10:00"],
          ["10:30", "12:00"],
        ],
      }),
      person(B, { 1: [["09:30", "12:00"]] }, [
        period("2026-11-02T07:45:00Z", "2026-11-02T08:15:00Z"),
      ]),
    ],
    closures: [period("2026-11-02T08:45:00Z", "2026-11-02T09:00:00Z")],
    expected: [
      ["2026-11-02T07:00:00.000Z", [A]],
      ["2026-11-02T07:15:00.000Z", [A]],
      ["2026-11-02T09:00:00.000Z", [A, B]],
      ["2026-11-02T09:15:00.000Z", [A, B]],
    ],
  },
  {
    name: "E2 one person throughout",
    date: ordinary,
    d: 60,
    b: 0,
    shop: { 1: [["09:00", "11:00"]] },
    people: [
      person(A, { 1: [["09:00", "10:00"]] }),
      person(B, { 1: [["10:00", "11:00"]] }),
    ],
    expected: [
      ["2026-11-02T07:00:00.000Z", [A]],
      ["2026-11-02T08:00:00.000Z", [B]],
    ],
  },
  {
    name: "E3 midnight grid closing touch",
    date: ordinary,
    d: 30,
    b: 15,
    shop: { 1: [["09:07", "10:00"]] },
    people: [person(A, { 1: [["09:07", "10:00"]] })],
    expected: [["2026-11-02T07:15:00.000Z", [A]]],
  },
  {
    name: "E3 one extra minute excludes",
    date: ordinary,
    d: 31,
    b: 15,
    shop: { 1: [["09:07", "10:00"]] },
    people: [person(A, { 1: [["09:07", "10:00"]] })],
    expected: [],
  },
  {
    name: "E4 week seam next-day buffer",
    date: "2026-11-07",
    d: 90,
    b: 30,
    shop: { 6: [["22:00", "24:00"]], 0: [["00:00", "02:00"]] },
    people: [person(A, { 6: [["22:00", "24:00"]], 0: [["00:00", "02:00"]] })],
    closures: [period("2026-11-07T22:30:00Z", "2026-11-07T23:00:00Z")],
    expected: [
      ["2026-11-07T20:00:00.000Z", [A]],
      ["2026-11-07T20:15:00.000Z", [A]],
      ["2026-11-07T20:30:00.000Z", [A]],
    ],
  },
  {
    name: "spring partial inverse image",
    date: "2026-03-29",
    d: 30,
    b: 0,
    shop: { 0: [["00:30", "01:30"]] },
    people: [person(A, { 0: [["00:30", "01:30"]] })],
    expected: [["2026-03-28T22:00:00.000Z", [A]]],
  },
  {
    name: "fold separated occurrences",
    date: "2026-10-24",
    d: 15,
    b: 0,
    shop: { 6: [["23:15", "23:45"]] },
    people: [person(A, { 6: [["23:15", "23:45"]] })],
    expected: [
      ["2026-10-24T20:15:00.000Z", [A]],
      ["2026-10-24T20:30:00.000Z", [A]],
      ["2026-10-24T21:15:00.000Z", [A]],
      ["2026-10-24T21:30:00.000Z", [A]],
    ],
  },
  {
    name: "fold excluded real gap",
    date: "2026-10-24",
    d: 45,
    b: 0,
    shop: { 6: [["23:15", "23:45"]] },
    people: [person(A, { 6: [["23:15", "23:45"]] })],
    expected: [],
  },
  {
    name: "fold first occurrence closure only",
    date: "2026-10-24",
    d: 15,
    b: 0,
    shop: { 6: [["23:15", "23:45"]] },
    people: [person(A, { 6: [["23:15", "23:45"]] })],
    closures: [period("2026-10-24T20:15:00Z", "2026-10-24T20:45:00Z")],
    expected: [
      ["2026-10-24T21:15:00.000Z", [A]],
      ["2026-10-24T21:30:00.000Z", [A]],
    ],
  },
];
vectors.push(
  {
    name: "valid Beirut 02:00 despite host Paris spring gap",
    date: "2026-03-29",
    d: 30,
    b: 0,
    shop: { 0: [["02:00", "02:30"]] },
    people: [person(A, { 0: [["02:00", "02:30"]] })],
    expected: [["2026-03-28T23:00:00.000Z", [A]]],
  },
  {
    name: "elapsed duration crosses fold",
    date: "2026-10-24",
    d: 60,
    b: 0,
    shop: { 6: [["23:00", "24:00"]] },
    people: [person(A, { 6: [["23:00", "24:00"]] })],
    expected: [
      ["2026-10-24T20:00:00.000Z", [A]],
      ["2026-10-24T20:15:00.000Z", [A]],
      ["2026-10-24T20:30:00.000Z", [A]],
      ["2026-10-24T20:45:00.000Z", [A]],
      ["2026-10-24T21:00:00.000Z", [A]],
    ],
  },
  {
    name: "fold all-day UTC subtraction removes both occurrences",
    date: "2026-10-24",
    d: 15,
    b: 0,
    shop: { 6: [["23:15", "23:45"]] },
    people: [person(A, { 6: [["23:15", "23:45"]] })],
    closures: [period("2026-10-23T21:00:00Z", "2026-10-24T22:00:00Z")],
    expected: [],
  },
  {
    name: "one-minute working interval cannot contain minimum service",
    date: "2026-11-02",
    d: 5,
    b: 0,
    shop: { 1: [["09:15", "09:16"]] },
    people: [person(A, { 1: [["09:15", "09:16"]] })],
    expected: [],
  },
);
export function expectedCandidates(v) {
  return v.expected.map(([starts_at, qualifying_staff_ids]) => ({
    starts_at,
    service_ends_at: new Date(
      Date.parse(starts_at) + v.d * 60000,
    ).toISOString(),
    required_ends_at: new Date(
      Date.parse(starts_at) + (v.d + v.b) * 60000,
    ).toISOString(),
    qualifying_staff_ids,
  }));
}
