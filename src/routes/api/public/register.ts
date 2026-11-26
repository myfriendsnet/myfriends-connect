import { createFileRoute } from "@tanstack/react-router";

// Публичный API регистрации устройства из приложения MyFriends (Android).
//   POST /api/public/register   Content-Type: application/json
// Тело и ответы описаны в LICENSING.md. Вызывается без входа в аккаунт, поэтому вся защита — внутри
// handleRegisterRequest: проверка формата, подпись ключом, ограничение частоты, чёрный список.
export const Route = createFileRoute("/api/public/register")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const { handleRegisterRequest } = await import("@/lib/license.server");
        return handleRegisterRequest(request);
      },
    },
  },
});
