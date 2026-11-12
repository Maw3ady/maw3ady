import { guardEditorNavigation } from "@/lib/owner-staff/navigation";
import { bookingCopy } from "@/lib/i18n/booking";

type Subscriber = {
  warn: () => boolean;
  accepted: () => void;
  ready: () => void;
};
const subscribers = new Set<Subscriber>();
let release: (() => void) | undefined;
let initialized = false;

/** One navigation guard for every booking form in a document, including older browsers. */
export function registerBookingNavigation(subscriber: Subscriber): () => void {
  subscribers.add(subscriber);
  if (!release)
    release = guardEditorNavigation(
      () => [...subscribers].some((item) => item.warn()),
      () => window.confirm(bookingCopy.dirty),
      () => subscribers.forEach((item) => item.accepted()),
      () => {
        initialized = true;
        subscribers.forEach((item) => item.ready());
      },
    );
  else if (initialized) subscriber.ready();
  return () => {
    subscribers.delete(subscriber);
    if (!subscribers.size) {
      release?.();
      release = undefined;
      initialized = false;
    }
  };
}
