import { GetServerSidePropsContext } from "next";
import { parseCookies } from "nookies";
import verifyRequest from "./verify-request/verify-request";
import type { NextApiRequest, NextApiResponse } from 'next';
import { setCookie } from "./helpers/cookies";

// Overwrite ServerResponse to allow `shopOrigin`
interface GetServerSideShopifyPropsContext extends GetServerSidePropsContext {
  shopOrigin?: string;
  host?: string;
}

export function authenticateShopifyPage(getServerSidePropsFunc?: Function) {
  return async (ctx: GetServerSideShopifyPropsContext) => {
    const authRoute = "/api/shopify/auth";
    const fallbackRoute = "/login";
    const verifyTokenUrl = `${process.env.HOST}/api/shopify/verify-token`;
    const cookies = parseCookies(ctx);
    const shopOrigin = ctx.query.shop ?? cookies.shopOrigin;
    const hostQuery = Array.isArray(ctx.query.host) ? ctx.query.host[0] : ctx.query.host;
    const host = hostQuery ?? cookies.host;

    if (hostQuery && ctx.res) {
      setCookie({ res: ctx.res, name: "host", value: hostQuery });
    }
    if (ctx.resolvedUrl !== fallbackRoute) {
      await verifyRequest({
        query: ctx.query,
        cookies,
        res: ctx.res,
        options: { authRoute, fallbackRoute, verifyTokenUrl },
      });
    }

    ctx.shopOrigin = shopOrigin as string;
    ctx.host = host as string;
    if (getServerSidePropsFunc) {
      const result = await getServerSidePropsFunc(ctx);

      return {
        props: {
          shopOrigin,
          host,
          ...result.props,
        },
      };
    }
    return { props: { shopOrigin, host } };
  };
}

export type NextShopifyApiRequest = NextApiRequest & {
  shopOrigin?: string;
  shopifyToken?: string;
  shopifyAssociatedUser?: string;
  host?: string;
}

export const authenticateShopifyAPI = (handler: (req: NextShopifyApiRequest, res: NextApiResponse) => Promise<void>) => async (req: NextShopifyApiRequest, res: NextApiResponse) => {
  if (!req) {
    throw new Error('Request is not available');
  }

  if (!res) {
    throw new Error('Response is not available');
  }

  const authRoute = "/api/shopify/auth";
  const fallbackRoute = "/login";
  const verifyTokenUrl = `${process.env.HOST}/api/shopify/verify-token`;
  await verifyRequest({ query: req.query, cookies: req.cookies, res, options: { authRoute, fallbackRoute, verifyTokenUrl } });
  req.host = req.cookies.host;

  req.shopOrigin = req.cookies.shopOrigin;
  req.shopifyToken = req.cookies.shopifyToken;
  req.shopifyAssociatedUser = req.cookies.shopifyAssociatedUser;

  return handler(req, res);
};

