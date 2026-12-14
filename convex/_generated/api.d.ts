/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as contact from "../contact.js";
import type * as crons from "../crons.js";
import type * as formModel from "../formModel.js";
import type * as newsletter from "../newsletter.js";
import type * as newsletterModel from "../newsletterModel.js";
import type * as providerUsage from "../providerUsage.js";
import type * as rateLimits from "../rateLimits.js";
import type * as serverAuth from "../serverAuth.js";
import type * as shop from "../shop.js";
import type * as shopModel from "../shopModel.js";
import type * as shopValidators from "../shopValidators.js";
import type * as validation from "../validation.js";
import type * as waitlist from "../waitlist.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  contact: typeof contact;
  crons: typeof crons;
  formModel: typeof formModel;
  newsletter: typeof newsletter;
  newsletterModel: typeof newsletterModel;
  providerUsage: typeof providerUsage;
  rateLimits: typeof rateLimits;
  serverAuth: typeof serverAuth;
  shop: typeof shop;
  shopModel: typeof shopModel;
  shopValidators: typeof shopValidators;
  validation: typeof validation;
  waitlist: typeof waitlist;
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
