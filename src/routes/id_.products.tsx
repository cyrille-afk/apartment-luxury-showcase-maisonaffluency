import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute("/id_/products")({ beforeLoad: () => { throw redirect({ to: "/id/designers", statusCode: 301 }); } });
