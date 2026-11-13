import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  menu: vi.fn(),
  context: vi.fn(),
  profile: vi.fn(),
  form: vi.fn(),
  notFound: vi.fn(),
}));
vi.mock("next/navigation", () => ({ notFound: mocks.notFound }));
vi.mock("@/lib/booking/server", () => ({
  loadBookingMenu: mocks.menu,
  bookingContext: mocks.context,
  loadCustomerProfile: mocks.profile,
}));
vi.mock("@/lib/auth/server", () => ({ getFormContext: mocks.form }));
vi.mock("@/components/booking/shell", () => ({ BookingShell: vi.fn() }));
vi.mock("@/components/booking/wizard", () => ({ BookingWizard: vi.fn() }));
vi.mock("@/components/booking/profile-form", () => ({
  CustomerProfileForm: vi.fn(),
}));
import PublicShop from "@/app/[citySlug]/[shopSlug]/page";
import PublicBooking from "@/app/[citySlug]/[shopSlug]/book/page";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.menu.mockResolvedValue(null);
  mocks.notFound.mockImplementation(() => {
    throw new Error("NEXT_HTTP_ERROR_FALLBACK;404");
  });
});

it.each([PublicShop, PublicBooking])(
  "returns not-found for an unavailable public shop before loading identity or booking forms",
  async (page) => {
    await expect(
      page({
        params: Promise.resolve({
          citySlug: "fictional-cedar",
          shopSlug: "fictional-unpublished",
        }),
      }),
    ).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    expect(mocks.notFound).toHaveBeenCalledOnce();
    expect(mocks.context).not.toHaveBeenCalled();
    expect(mocks.profile).not.toHaveBeenCalled();
    expect(mocks.form).not.toHaveBeenCalled();
  },
);
