import { describe, expect, it } from "vitest";
import { configSupabase } from "@/lib/config-supabase";

const CLAVE = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.abcdefghijklmnop";

describe("configSupabase", () => {
  it("valores vacíos dan null", () => {
    expect(configSupabase(undefined, undefined)).toBeNull();
    expect(configSupabase("", CLAVE)).toBeNull();
    expect(configSupabase("https://abcd.supabase.co", "  ")).toBeNull();
  });

  it("valores de ejemplo dan null", () => {
    expect(configSupabase("https://your-project.supabase.co", CLAVE)).toBeNull();
    expect(configSupabase("https://abcd.supabase.co", "<tu-clave-anon-de-ejemplo-larga>")).toBeNull();
    expect(configSupabase("https://abcd.supabase.co", "changeme-changeme-changeme")).toBeNull();
  });

  it("una clave corta da null", () => {
    expect(configSupabase("https://abcd.supabase.co", "corta")).toBeNull();
  });

  it("sin https da null, salvo localhost", () => {
    expect(configSupabase("http://abcd.supabase.co", CLAVE)).toBeNull();
    expect(configSupabase("http://localhost:54321", CLAVE)).toEqual({ url: "http://localhost:54321", key: CLAVE });
  });

  it("una configuración válida devuelve { url, key }", () => {
    expect(configSupabase(" https://abcd.supabase.co ", CLAVE)).toEqual({ url: "https://abcd.supabase.co", key: CLAVE });
  });
});
