export async function onRequestGet({ data }) {
  return Response.json({ authenticated: true, user: { id: data.user.id, email: data.user.email } });
}
