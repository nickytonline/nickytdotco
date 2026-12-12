import type { WebMCP } from "@w3c/webmcp-polyfill";
import { isNumber, isObject, isString } from "../../utils/type-guards";
import { TALKS_DEFAULT_LIMIT, TALKS_MAX_LIMIT } from "./siteData";
import { getModelContext, isAbortError } from "./shared";

type FetchFn = typeof globalThis.fetch;

type ExecuteOptions = { signal: AbortSignal };

export const SITE_TOOL_ERROR = "This information is temporarily unavailable.";

export const LIST_TALKS_TOOL_NAME = "list_talks";
export const LIST_PROJECTS_TOOL_NAME = "list_projects";
export const GET_PROFILE_TOOL_NAME = "get_profile";

export const listTalksInputSchema = {
  type: "object",
  properties: {
    topic: {
      type: "string",
      description:
        "Optional topic tag to filter by, for example mcp, zero trust, or web development.",
    },
    year: {
      type: "integer",
      description: "Optional four-digit year to filter by.",
    },
    limit: {
      type: "integer",
      description: `Maximum talks to return (1-${TALKS_MAX_LIMIT}). Defaults to ${TALKS_DEFAULT_LIMIT}.`,
      minimum: 1,
      maximum: TALKS_MAX_LIMIT,
    },
  },
  additionalProperties: false,
};

const emptyInputSchema = {
  type: "object",
  properties: {},
  additionalProperties: false,
};

/** Tools return plain objects; the WebMCP runtime serializes them to JSON. */
async function callEndpoint(
  path: string,
  { signal }: ExecuteOptions,
  fetchFn: FetchFn
): Promise<object> {
  try {
    const response = await fetchFn(path, { signal });

    if (!response.ok) {
      return { error: SITE_TOOL_ERROR };
    }

    return await response.json();
  } catch (error) {
    if (isAbortError(error) || signal.aborted) {
      throw error;
    }

    return { error: SITE_TOOL_ERROR };
  }
}

function parseTalksInput<Input>(value: Input) {
  if (!isObject(value)) return {};

  const fields = new Map(Object.entries(value));
  const topic = fields.get("topic");
  const year = fields.get("year");
  const limit = fields.get("limit");

  return {
    topic: isString(topic) && topic.trim() ? topic.trim() : undefined,
    year: isNumber(year) ? year : undefined,
    limit: isNumber(limit) ? limit : undefined,
  };
}

export function executeListTalksTool<Input>(
  input: Input,
  options: ExecuteOptions,
  fetchFn: FetchFn = globalThis.fetch
): Promise<object> {
  const { topic, year, limit } = parseTalksInput(input);
  const params = new URLSearchParams();

  if (topic) params.set("topic", topic);

  if (year !== undefined) params.set("year", String(year));

  if (limit !== undefined) params.set("limit", String(limit));

  const query = params.toString();

  return callEndpoint(
    `/api/webmcp/talks${query ? `?${query}` : ""}`,
    options,
    fetchFn
  );
}

export function executeListProjectsTool<Input>(
  _input: Input,
  options: ExecuteOptions,
  fetchFn: FetchFn = globalThis.fetch
): Promise<object> {
  return callEndpoint("/api/webmcp/projects", options, fetchFn);
}

export function executeGetProfileTool<Input>(
  _input: Input,
  options: ExecuteOptions,
  fetchFn: FetchFn = globalThis.fetch
): Promise<object> {
  return callEndpoint("/api/webmcp/profile", options, fetchFn);
}

export const siteTools = [
  {
    name: LIST_TALKS_TOOL_NAME,
    title: "List talks",
    description:
      "List conference talks and presentations by the site author, newest first. " +
      "Optionally filter by topic tag or year. Returns titles, URLs, events, dates, tags, and video links.",
    inputSchema: listTalksInputSchema,
    execute: executeListTalksTool,
  },
  {
    name: LIST_PROJECTS_TOOL_NAME,
    title: "List projects",
    description:
      "List open source projects featured on the site, with descriptions, languages, roles, and GitHub stats.",
    inputSchema: emptyInputSchema,
    execute: executeListProjectsTool,
  },
  {
    name: GET_PROFILE_TOOL_NAME,
    title: "Get profile",
    description:
      "Get the site author's name, short description, website, social profiles, and links to the about, speaking, talks, projects, and blog pages.",
    inputSchema: emptyInputSchema,
    execute: executeGetProfileTool,
  },
] as const;

/** Registers the read-only site data tools with WebMCP, when it is available. */
export async function registerSiteTools(
  options?: WebMCP.ModelContextRegisterToolOptions
): Promise<boolean> {
  const modelContext = await getModelContext();

  if (!modelContext) {
    return false;
  }

  for (const tool of siteTools) {
    await modelContext.registerTool(
      {
        name: tool.name,
        title: tool.title,
        description: tool.description,
        inputSchema: tool.inputSchema,
        annotations: { readOnlyHint: true },
        execute: (input, executeOptions) => tool.execute(input, executeOptions),
      },
      options
    );
  }

  return true;
}
