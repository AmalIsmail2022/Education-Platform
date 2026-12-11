import { connection } from "next/server";

async function notFound(request) {
  await connection();
  return Response.json(
    { message: `not found - ${request.nextUrl.pathname}` },
    { status: 404 }
  );
}

export { notFound as GET, notFound as POST, notFound as PUT, notFound as DELETE };
