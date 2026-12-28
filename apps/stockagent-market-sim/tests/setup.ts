import { mock } from "bun:test";

// server-only throws outside a Server Component; the tests import server code directly.
mock.module("server-only", () => ({}));
