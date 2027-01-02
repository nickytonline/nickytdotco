import { createSocialCardHandler } from "../lib/social-card-response";
import { ENV } from "varlock/env";

export const prerender = false;

export const GET = createSocialCardHandler(ENV.OG_IMAGE_SIGNING_SECRET);
