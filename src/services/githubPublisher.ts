import { z } from "zod";
import { parseStoreData } from "@/domain/schema";
import type { StoreData } from "@/domain/types";
import { serializeStoreData } from "./storeRepository";

export const GITHUB_CONFIG_STORAGE_KEY = "aks_github_config";

export interface GitHubConfig {
  owner: string;
  repo: string;
  branch: string;
  path: string;
  token: string;
}

export const DEFAULT_GITHUB_CONFIG: Readonly<Omit<GitHubConfig, "token">> = {
  owner: "akatsukistore",
  repo: "akatsuki-store",
  branch: "main",
  path: "public/store-data.json",
};

export interface PublishStoreDataParams extends GitHubConfig {
  data: StoreData;
  commitMessage?: string;
}

export interface PublishResult {
  commitSha: string;
  contentSha: string;
  htmlUrl: string;
}

const storedConfigSchema = z.object({
  owner: z.string(),
  repo: z.string(),
  branch: z.string(),
  path: z.string(),
  token: z.string(),
});

const githubGetContentsSchema = z.object({
  sha: z.string().min(1),
});

const githubPutContentsSchema = z.object({
  commit: z.object({
    sha: z.string().min(1),
    html_url: z.string().optional(),
  }),
  content: z
    .object({
      sha: z.string().min(1),
      html_url: z.string().optional(),
    })
    .nullable()
    .optional(),
});

const githubErrorSchema = z.object({
  message: z.string().min(1),
});

export function encodeBase64Utf8(content: string): string {
  const bytes = new TextEncoder().encode(content);
  const chunkSize = 0x8000;
  const binaryChunks: string[] = [];

  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const slice = bytes.subarray(offset, offset + chunkSize);
    let chunk = "";
    for (const byte of slice) {
      chunk += String.fromCharCode(byte);
    }
    binaryChunks.push(chunk);
  }

  return btoa(binaryChunks.join(""));
}

export function getStoredGitHubConfig(): GitHubConfig {
  const fallback: GitHubConfig = {
    ...DEFAULT_GITHUB_CONFIG,
    token: "",
  };

  if (typeof window === "undefined") {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(GITHUB_CONFIG_STORAGE_KEY);
    if (!raw) {
      return fallback;
    }

    const parsedJson: unknown = JSON.parse(raw);
    const validated = storedConfigSchema.safeParse(parsedJson);
    if (!validated.success) {
      return fallback;
    }

    return {
      owner: validated.data.owner.trim() || DEFAULT_GITHUB_CONFIG.owner,
      repo: validated.data.repo.trim() || DEFAULT_GITHUB_CONFIG.repo,
      branch: validated.data.branch.trim() || DEFAULT_GITHUB_CONFIG.branch,
      path: validated.data.path.trim() || DEFAULT_GITHUB_CONFIG.path,
      token: validated.data.token.trim(),
    };
  } catch {
    return fallback;
  }
}

export function saveStoredGitHubConfig(config: GitHubConfig): void {
  if (typeof window === "undefined") {
    return;
  }

  const sanitized: GitHubConfig = {
    owner: config.owner.trim() || DEFAULT_GITHUB_CONFIG.owner,
    repo: config.repo.trim() || DEFAULT_GITHUB_CONFIG.repo,
    branch: config.branch.trim() || DEFAULT_GITHUB_CONFIG.branch,
    path: config.path.trim() || DEFAULT_GITHUB_CONFIG.path,
    token: config.token.trim(),
  };

  window.localStorage.setItem(
    GITHUB_CONFIG_STORAGE_KEY,
    JSON.stringify(sanitized),
  );
}

export function clearStoredGitHubConfig(): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.removeItem(GITHUB_CONFIG_STORAGE_KEY);
  } catch {
    // Ignore storage access failures.
  }
}

function encodeGitHubFilePath(filePath: string): string {
  return filePath
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

async function readGitHubErrorMessage(response: Response): Promise<string> {
  try {
    const payload: unknown = await response.json();
    const parsed = githubErrorSchema.safeParse(payload);
    if (parsed.success) {
      return parsed.data.message;
    }
  } catch {
    // Fallback to HTTP status message.
  }

  return `HTTP ${response.status} ${response.statusText}`.trim();
}

export async function publishStoreDataToGitHub(
  params: PublishStoreDataParams,
): Promise<PublishResult> {
  const owner = params.owner.trim();
  const repo = params.repo.trim();
  const branch = params.branch.trim();
  const path = params.path.trim().replace(/^\/+/, "");
  const token = params.token.trim();

  if (!owner || !repo || !branch || !path) {
    throw new Error("GitHub repository owner, repo, branch, and path are required");
  }

  if (!token) {
    throw new Error("GitHub Personal Access Token is required");
  }

  const validated = parseStoreData(params.data);
  if (!validated.success) {
    throw new Error(`Cannot publish invalid store data: ${validated.error}`);
  }

  const serialized = serializeStoreData(validated.data);
  const encodedContent = encodeBase64Utf8(serialized);
  const encodedPath = encodeGitHubFilePath(path);
  const baseUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}`;

  const authHeaders: Readonly<Record<string, string>> = {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "X-GitHub-Api-Version": "2022-11-28",
  };

  let existingSha: string | undefined;
  const getResponse = await fetch(
    `${baseUrl}?ref=${encodeURIComponent(branch)}`,
    {
      method: "GET",
      headers: authHeaders,
      cache: "no-store",
    },
  );

  if (getResponse.ok) {
    const getPayload: unknown = await getResponse.json();
    const parsedGet = githubGetContentsSchema.safeParse(getPayload);
    if (!parsedGet.success) {
      throw new Error("Unexpected GitHub contents response: missing file SHA");
    }
    existingSha = parsedGet.data.sha;
  } else if (getResponse.status !== 404) {
    const errorMessage = await readGitHubErrorMessage(getResponse);
    throw new Error(`GitHub lookup failed: ${errorMessage}`);
  }

  const commitMessage =
    params.commitMessage?.trim() ||
    `chore(store): update ${path} from admin console`;

  const requestBody: {
    message: string;
    content: string;
    branch: string;
    sha?: string;
  } = {
    message: commitMessage,
    content: encodedContent,
    branch,
  };

  if (existingSha !== undefined) {
    requestBody.sha = existingSha;
  }

  const putResponse = await fetch(baseUrl, {
    method: "PUT",
    headers: {
      ...authHeaders,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(requestBody),
  });

  if (!putResponse.ok) {
    const errorMessage = await readGitHubErrorMessage(putResponse);
    throw new Error(`GitHub publish failed: ${errorMessage}`);
  }

  const putPayload: unknown = await putResponse.json();
  const parsedPut = githubPutContentsSchema.safeParse(putPayload);
  if (!parsedPut.success) {
    throw new Error("Unexpected GitHub publish response payload");
  }

  return {
    commitSha: parsedPut.data.commit.sha,
    contentSha: parsedPut.data.content?.sha ?? "",
    htmlUrl:
      parsedPut.data.content?.html_url ??
      parsedPut.data.commit.html_url ??
      "",
  };
}
