import { defineCollection } from "astro:content";
import { z } from "astro/zod";
import { glob } from "astro/loaders";

const guidesCollection = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "src/content/guides" }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    description: z.string(),
    url: z.url(),
    cover_image: z.string().optional(),
    source: z.string(),
    tags: z.array(z.string()).optional(),
    featured: z.boolean().optional(),
  }),
});

export const collections = {
  guides: guidesCollection,
};
