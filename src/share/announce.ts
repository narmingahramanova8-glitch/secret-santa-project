// The "names are drawn" message the organizer pastes into the group chat (FR-035). No pairing, ever.
import { copy } from "../copy";

export function announceMessage(eventName: string, groupLink: string): string {
  return copy.announceMessage(eventName.trim() || copy.appName, groupLink);
}
