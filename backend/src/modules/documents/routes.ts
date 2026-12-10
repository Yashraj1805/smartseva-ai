import type { FastifyInstance } from 'fastify';
import { prisma } from '../../lib/prisma.js';
import { canActOnApplication, canViewApplication } from '../../lib/rbac.js';
import { recordApplicationEvent } from '../../lib/audit.js';
import { addDocumentSchema, verifyDocumentSchema } from './schemas.js';

export default async function documentRoutes(fastify: FastifyInstance) {
  fastify.post('/api/applications/:id/documents', { preHandler: fastify.authenticate }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = addDocumentSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'invalid_input', message: parsed.error.flatten().fieldErrors });
    }

    const application = await prisma.application.findUnique({ where: { id } });
    if (!application) return reply.code(404).send({ error: 'not_found', message: 'Application not found.' });

    const user = request.authUser!;
    if (!canActOnApplication(user, application)) {
      return reply.code(403).send({ error: 'forbidden', message: 'You cannot add documents to this application.' });
    }

    const document = await prisma.$transaction(async (tx) => {
      const doc = await tx.document.create({
        data: { applicationId: id, type: parsed.data.type, fileName: parsed.data.fileName },
      });
      await recordApplicationEvent(tx, {
        applicationId: id,
        userId: user.id,
        action: 'DOCUMENT_ADDED',
        newValue: `${parsed.data.type}: ${parsed.data.fileName}`,
      });
      return doc;
    });

    return reply.code(201).send({ document });
  });

  fastify.patch(
    '/api/applications/:id/documents/:documentId',
    { preHandler: fastify.authenticate },
    async (request, reply) => {
      const { id, documentId } = request.params as { id: string; documentId: string };
      const parsed = verifyDocumentSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'invalid_input', message: parsed.error.flatten().fieldErrors });
      }

      const application = await prisma.application.findUnique({ where: { id } });
      if (!application) return reply.code(404).send({ error: 'not_found', message: 'Application not found.' });

      const user = request.authUser!;
      if (!canActOnApplication(user, application)) {
        return reply.code(403).send({ error: 'forbidden', message: 'You cannot verify documents on this application.' });
      }

      const existingDoc = await prisma.document.findFirst({ where: { id: documentId, applicationId: id } });
      if (!existingDoc) return reply.code(404).send({ error: 'not_found', message: 'Document not found.' });

      const document = await prisma.$transaction(async (tx) => {
        const doc = await tx.document.update({
          where: { id: documentId },
          data: {
            status: parsed.data.status,
            remarks: parsed.data.remarks,
            verifiedById: user.id,
            verifiedAt: new Date(),
          },
        });
        await recordApplicationEvent(tx, {
          applicationId: id,
          userId: user.id,
          action: parsed.data.status === 'REJECTED' ? 'DOCUMENT_REJECTED' : 'DOCUMENT_VERIFIED',
          previousValue: existingDoc.status,
          newValue: parsed.data.status,
          reason: parsed.data.remarks,
        });
        return doc;
      });

      return reply.send({ document });
    },
  );

  fastify.get('/api/applications/:id/documents', { preHandler: fastify.authenticate }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const application = await prisma.application.findUnique({ where: { id } });
    if (!application) return reply.code(404).send({ error: 'not_found', message: 'Application not found.' });
    if (!canViewApplication(request.authUser!, application)) {
      return reply.code(403).send({ error: 'forbidden', message: 'You cannot view this application.' });
    }
    const documents = await prisma.document.findMany({ where: { applicationId: id }, orderBy: { uploadedAt: 'asc' } });
    return reply.send({ documents });
  });
}
