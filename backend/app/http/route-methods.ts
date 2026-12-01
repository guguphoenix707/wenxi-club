import type { FastifyInstance, HTTPMethods } from 'fastify';
export type RouteMethods = (path: string) => ReadonlySet<string> | undefined;
const METHODS: HTTPMethods[] = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'];

export function createRouteMethods(
  fastify: FastifyInstance,
  exact: ReadonlyMap<string, ReadonlySet<string>>,
): RouteMethods {
  return (path) => {
    const known = exact.get(path);
    if (known) return known;
    // Delegate parameter and wildcard matching to Fastify's own router.
    const methods = METHODS.filter((method) => fastify.findRoute({ method, url: path }));
    return methods.length ? new Set(methods) : undefined;
  };
}
