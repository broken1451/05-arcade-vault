# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Arcade Vault: a platform to play games online and compete for the highest score (per README, written in Spanish). The project follows a spec-driven workflow (`/spec` and `/spec-impl`) using skills from `Klerith/fernando-skills` (`npx skills@latest add Klerith/fernando-skills`). Currently it is still the unmodified Create Next App scaffold (`app/page.tsx`, default metadata in `app/layout.tsx`).

## Commands

- `npm run dev` — start dev server (Next.js with Turbopack)
- `npm run build` / `npm start` — production build / serve
- `npm run lint` — ESLint (flat config in `eslint.config.mjs`; there is no `--fix` baked into the script)
- No test runner is configured yet.

## Stack and conventions

- Next.js 16.5.1, React 19.3.1, TypeScript (strict), Tailwind CSS v4 via `@tailwindcss/turbopack` loader (configured in `next.config.ts`). Tailwind is imported in `app/globals.css` with `@import "tailwindcss"`; theme tokens (`--background`, `--foreground`, fonts) are defined there with a dark-mode media query.
- App Router only, under `app/`. Path alias `@/*` maps to the repo root (not `src/`).
- This Next.js version has breaking changes from older releases. Per `AGENTS.md`, read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code, and heed deprecation notices. For example, `app/layout.tsx` uses the globally available `LayoutProps<"/">` type helper instead of hand-written props.
- `next dev` regenerates the managed blocks in `AGENTS.md`; commit it along with your work rather than reverting it.
