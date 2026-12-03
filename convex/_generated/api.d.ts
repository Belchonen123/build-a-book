/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as anchorDetection from "../anchorDetection.js";
import type * as authz from "../authz.js";
import type * as books from "../books.js";
import type * as charGen from "../charGen.js";
import type * as characters from "../characters.js";
import type * as files from "../files.js";
import type * as imageGen from "../imageGen.js";
import type * as infographicActions from "../infographicActions.js";
import type * as infographicDrafts from "../infographicDrafts.js";
import type * as jobs from "../jobs.js";
import type * as kdp from "../kdp.js";
import type * as lib_infographicOverlay from "../lib/infographicOverlay.js";
import type * as lib_pageTypes from "../lib/pageTypes.js";
import type * as pages from "../pages.js";
import type * as pdf from "../pdf.js";
import type * as series from "../series.js";
import type * as seriesGen from "../seriesGen.js";
import type * as storyGen from "../storyGen.js";
import type * as stub from "../stub.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  anchorDetection: typeof anchorDetection;
  authz: typeof authz;
  books: typeof books;
  charGen: typeof charGen;
  characters: typeof characters;
  files: typeof files;
  imageGen: typeof imageGen;
  infographicActions: typeof infographicActions;
  infographicDrafts: typeof infographicDrafts;
  jobs: typeof jobs;
  kdp: typeof kdp;
  "lib/infographicOverlay": typeof lib_infographicOverlay;
  "lib/pageTypes": typeof lib_pageTypes;
  pages: typeof pages;
  pdf: typeof pdf;
  series: typeof series;
  seriesGen: typeof seriesGen;
  storyGen: typeof storyGen;
  stub: typeof stub;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
