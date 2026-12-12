import "server-only";
import { isSupabaseConfigured } from "../config";
import { DemoRepo } from "./demo/repo";
import type { Repo } from "./repo";
import { SupabaseRepo } from "./supabase/repo";

let demo: DemoRepo | null = null;

/** Picks the live Supabase backend when configured, otherwise the labelled demo backend. */
export function getRepo(): Repo {
  if (isSupabaseConfigured) return new SupabaseRepo();
  demo ??= new DemoRepo();
  return demo;
}

export type { Repo, Viewer } from "./repo";
