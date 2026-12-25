import pages from "../../content/pages.json";
import events from "../../content/events.json";
import media from "../../content/media.json";
import { schema } from "../content/model";
export const files = { read: () => schema.parse({ pages, events, media }) };
