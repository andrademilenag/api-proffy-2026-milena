import type { FastifyReply, FastifyRequest } from "fastify"
import jwt from "jsonwebtoken"
import z from "zod"
import { env } from "../../utils/env.ts"

const jwtPayloadSchema = z.object({
    sub: z.string(),
    role: z.enum(["student", "teacher"])
})

export type JWTPayload = z.infer<typeof jwtPayloadSchema>

export async function checkRequestJWT(request: FastifyRequest, reply: FastifyReply) {
    const rawToken = request.cookies.token ?? request.headers.authorization

    if (!rawToken) {
        return reply.status(401).send()
    }

    const token = rawToken.replace(/^Bearer\s+/i, "")

    try {
        const decoded = jwt.verify(token, env.JWT_TOKEN)
        const payload = jwtPayloadSchema.parse(decoded)

        request.user = payload
    } catch {
        return reply.status(401).send()
    }
}