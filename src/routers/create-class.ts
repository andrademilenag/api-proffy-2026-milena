import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod"
import z from "zod"
import { db } from "../database/client.ts"
import { classes, classSchedule } from "../database/schema.ts"
import { checkRequestJWT } from "../routes/hooks/check-request-jwt.ts"
import { getAuthenticatedUserFromRequest } from "../utils/get-authenticated-user-from-request.ts"

export const createClassRouter: FastifyPluginAsyncZod = async (server) => {
    server.post("/classes", {
        preHandler: [checkRequestJWT],
        schema: {
            tags: ["Classes"],
            summary: "Create Class",
            security: [{ bearerAuth: [] }],
            body: z.object({
                subject: z.string("A matéria é obrigatória"),
                cost: z.number("O custo é obrigatório").nonnegative(),
                schedule: z.array(z.object({
                    weekDay: z.number().int().min(0).max(6),
                    from: z.number().int(),
                    to: z.number().int()
                })).default([])
            }),
            response: {
                201: z.object({ classId: z.uuid() }),
                401: z.null().describe("Não autenticado")
            }
        }
    }, async (request, reply) => {
        const user = getAuthenticatedUserFromRequest(request)
        const { subject, cost, schedule } = request.body

        const classId = await db.transaction(async (tx) => {
            const [created] = await tx.insert(classes).values({
                subject,
                cost: String(cost),
                userId: user.sub
            }).returning()

            if (schedule.length > 0) {
                await tx.insert(classSchedule).values(
                    schedule.map((item) => ({ ...item, classId: created.id }))
                )
            }
            return created.id
        })

        return reply.status(201).send({ classId })
    })
}