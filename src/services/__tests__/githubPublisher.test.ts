import { afterEach, describe, expect, it, vi } from "vitest";
import type { StoreData } from "@/domain/types";
import {
  clearStoredGitHubConfig,
  DEFAULT_GITHUB_CONFIG,
  encodeBase64Utf8,
  getStoredGitHubConfig,
  publishStoreDataToGitHub,
  saveStoredGitHubConfig,
} from "../githubPublisher";

const sampleStoreData: StoreData = {
  schemaVersion: 1,
  name: "akatsuki-Store",
  whatsapp: "0658613828",
  logoUrl: "/assets/logo.jpg",
  backdropUrl: "/assets/akatsuki-cloud-bg.jpg",
  products: [
    {
      id: "free-fire",
      name: "Free Fire",
      publisher: "Garena",
      fulfillmentType: "id",
      imageUrl: "/assets/free-fire.jpg",
      offers: [{ id: "ff-110", label: "110 Diamonds", price: "290 DA" }],
    },
  ],
  paymentMethods: [
    {
      id: "baridimob",
      name: "BaridiMob",
      accountLabel: "BaridiMob RIP",
      value: "00799999002298148844",
    },
  ],
  bannedIdentifiers: [],
};

describe("githubPublisher", () => {
  afterEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it("encodes UTF-8 strings including Arabic and French safely to base64", () => {
    const sample = "akatsuki-Store | شحن فوري | Recharge";
    const encoded = encodeBase64Utf8(sample);
    const decodedBytes = Uint8Array.from(atob(encoded), (char) =>
      char.charCodeAt(0),
    );
    const decoded = new TextDecoder().decode(decodedBytes);
    expect(decoded).toBe(sample);
  });

  it("loads defaults, saves, and clears stored GitHub config", () => {
    expect(getStoredGitHubConfig()).toEqual({
      ...DEFAULT_GITHUB_CONFIG,
      token: "",
    });

    saveStoredGitHubConfig({
      owner: "my-org",
      repo: "my-store",
      branch: "production",
      path: "public/store-data.json",
      token: "ghp_test_token",
    });

    expect(getStoredGitHubConfig()).toEqual({
      owner: "my-org",
      repo: "my-store",
      branch: "production",
      path: "public/store-data.json",
      token: "ghp_test_token",
    });

    clearStoredGitHubConfig();
    expect(getStoredGitHubConfig().token).toBe("");
  });

  it("publishes updated store-data.json using existing file SHA", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ sha: "existing-file-sha" }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            commit: {
              sha: "new-commit-sha",
              html_url: "https://github.com/akatsukistore/akatsuki-store/commit/new",
            },
            content: {
              sha: "new-content-sha",
              html_url:
                "https://github.com/akatsukistore/akatsuki-store/blob/main/public/store-data.json",
            },
          }),
          { status: 200 },
        ),
      );

    const result = await publishStoreDataToGitHub({
      ...DEFAULT_GITHUB_CONFIG,
      token: "ghp_secret",
      data: sampleStoreData,
    });

    expect(result.commitSha).toBe("new-commit-sha");
    expect(result.contentSha).toBe("new-content-sha");
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});
