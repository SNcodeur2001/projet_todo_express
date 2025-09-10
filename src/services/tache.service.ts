import { TacheRepository } from "../repositories/tache.repositorie";
import { PermissionService } from "./permission.service";
import { AttachmentService } from "./attachment.service";
import {
  mnCreateTacheSchema,
  mnUpdateTacheSchema,
} from "../validators/tache.validator";

export class TacheService {
  private mnTacheRepository: TacheRepository;
  private permissionService: PermissionService;
  private attachmentService: AttachmentService;

  constructor() {
    this.mnTacheRepository = new TacheRepository();
    this.permissionService = new PermissionService();
    this.attachmentService = new AttachmentService();
  }

  async getAllTaches() {
    return this.mnTacheRepository.findAll();
  }

  async getTacheById(mnId: number) {
    const mnTache = await this.mnTacheRepository.findById(mnId);
    if (!mnTache) {
      throw new Error(`Tâche avec id ${mnId} introuvable`);
    }
    return mnTache;
  }

  async createTache(mnData: unknown & { userId: number }) {
    const { userId, ...dataToParse } = mnData;
    const mnParsed = mnCreateTacheSchema.parse(dataToParse);
    return this.mnTacheRepository.create({ ...mnParsed, userId });
  }

  async updateTache(mnId: number, mnData: unknown, userId: number) {
    const canModify = await this.permissionService.checkUserCanModifyTache(mnId, userId);
    if (!canModify) {
      throw new Error("Accès interdit : vous n'avez pas les permissions pour modifier cette tâche");
    }

    const mnParsed = mnUpdateTacheSchema.parse(mnData);
    return this.mnTacheRepository.update(mnId, mnParsed);
  }

  async deleteTache(mnId: number, userId: number) {
    const canDelete = await this.permissionService.checkUserCanDeleteTache(mnId, userId);
    if (!canDelete) {
      throw new Error("Accès interdit : vous n'avez pas les permissions pour supprimer cette tâche");
    }

    return this.mnTacheRepository.delete(mnId);
  }

  async marquerTacheTermine(mnId: number, userId: number) {
    const canModify = await this.permissionService.checkUserCanModifyTache(mnId, userId);
    if (!canModify) {
      throw new Error("Accès interdit : vous n'avez pas les permissions pour modifier cette tâche");
    }

    return this.mnTacheRepository.marquerTacheTermine(mnId);
  }

  // Nouvelles méthodes pour les permissions
  async assignPermission(tacheId: number, targetUserId: number, permission: string, creatorUserId: number) {
    // Vérifier que l'utilisateur est le créateur de la tâche
    const tache = await this.getTacheById(tacheId);
    if (tache.userId !== creatorUserId) {
      throw new Error("Seul le créateur de la tâche peut attribuer des permissions");
    }

    return this.permissionService.assignPermission({
      tacheId,
      userId: targetUserId,
      permission: permission as any
    });
  }

  async getTachePermissions(tacheId: number, userId: number) {
    // Vérifier que l'utilisateur est le créateur de la tâche
    const tache = await this.getTacheById(tacheId);
    if (tache.userId !== userId) {
      throw new Error("Seul le créateur de la tâche peut voir les permissions");
    }

    return this.permissionService.getTachePermissions(tacheId);
  }

  async removePermission(tacheId: number, targetUserId: number, creatorUserId: number) {
    // Vérifier que l'utilisateur est le créateur de la tâche
    const tache = await this.getTacheById(tacheId);
    if (tache.userId !== creatorUserId) {
      throw new Error("Seul le créateur de la tâche peut retirer des permissions");
    }

    return this.permissionService.removePermission(tacheId, targetUserId);
  }

  // Nouvelles méthodes pour les pièces jointes
  async addAttachment(tacheId: number, fileData: {
    filename: string;
    originalName: string;
    mimetype: string;
    size: number;
  }, userId: number) {
    const canModify = await this.permissionService.checkUserCanModifyTache(tacheId, userId);
    if (!canModify) {
      throw new Error("Accès interdit : vous n'avez pas les permissions pour ajouter des pièces jointes");
    }

    return this.attachmentService.createAttachment({
      tacheId,
      ...fileData
    });
  }

  async getTacheAttachments(tacheId: number, userId: number) {
    const canRead = await this.permissionService.checkUserCanReadTache(tacheId, userId);
    if (!canRead) {
      throw new Error("Accès interdit : vous n'avez pas les permissions pour voir cette tâche");
    }

    return this.attachmentService.getAttachmentsByTacheId(tacheId);
  }

  async deleteAttachment(attachmentId: number, userId: number) {
    const attachment = await this.attachmentService.getAttachmentById(attachmentId);
    if (!attachment) {
      throw new Error("Pièce jointe introuvable");
    }

    const canModify = await this.permissionService.checkUserCanModifyTache(attachment.tacheId, userId);
    if (!canModify) {
      throw new Error("Accès interdit : vous n'avez pas les permissions pour supprimer cette pièce jointe");
    }

    return this.attachmentService.deleteAttachment(attachmentId);
  }
}
