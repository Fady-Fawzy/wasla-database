// Consolidated single-request workspace loader with ETag revalidation and session-scoped materials caching.
import {
  groupMessagesIntoThreads,
  mapClientQuotationDto,
  mapCompanyMaterialRequestDto,
  mapComplaintDto,
  mapMaterialDto,
  mapMaterialTransferDto,
  mapMessageDto,
  mapMovementSuggestionsDto,
  mapPaymentDto,
  mapProjectDto,
  mapProjectMaterialRequestDto,
  mapProjectStockDto,
  mapProjectTaskDto,
  mapSiteInspectionDto,
  mapSupplierOfferDto,
  mapUserAccountDto,
  mapWarehouseDto,
  mapWarehouseStockDto,
  mapWorkRequestDto,
} from "../api/mappers.js";
import { readCached, writeCached } from "../../utils/resourceCache.js";
import { normalizePage, runDomainOperation } from "./serviceRuntime.js";

const MATERIALS_CACHE_KEY = "workspace:materials";

function mapContacts(page) {
  return normalizePage(page, (dto) => ({ userId: dto.userId, name: dto.name, role: dto.role }));
}

function mapAssignment(payload) {
  const worker = mapUserAccountDto(payload.worker);
  return {
    worker,
    assignedTask: payload.assignedTask ? mapProjectTaskDto(payload.assignedTask, { workers: [worker] }) : null,
    project: payload.project ? mapProjectDto(payload.project) : null,
    supervisor: payload.supervisor ? mapUserAccountDto(payload.supervisor) : null,
    mainEngineer: payload.mainEngineer ? mapUserAccountDto(payload.mainEngineer) : null,
  };
}

function mapWorkspacePayload(raw, viewerUserId, cachedMaterials) {
  const materialsPage = raw.materials
    ? normalizePage(raw.materials, mapMaterialDto)
    : cachedMaterials ?? { items: [], total: 0, page: 1, pageSize: 0 };

  const messagesPage = raw.messages ? normalizePage(raw.messages, mapMessageDto) : { items: [], total: 0 };
  const conversations = groupMessagesIntoThreads(messagesPage.items, viewerUserId);

  switch (raw.role) {
    case "Administrator": {
      const pages = {
        users: normalizePage(raw.users, mapUserAccountDto),
        projects: normalizePage(raw.projects, mapProjectDto),
        inspections: normalizePage(raw.inspections, (dto) => mapSiteInspectionDto(dto)),
        materials: materialsPage,
        warehouses: normalizePage(raw.warehouses, mapWarehouseDto),
        companyRequests: normalizePage(raw.companyRequests, (dto) => mapCompanyMaterialRequestDto(dto)),
        payments: normalizePage(raw.payments, (dto) => mapPaymentDto(dto)),
        complaints: normalizePage(raw.complaints, mapComplaintDto),
        workRequests: normalizePage(raw.workRequests, mapWorkRequestDto),
        quotations: normalizePage(raw.quotations, (dto) => mapClientQuotationDto(dto)),
        tasks: normalizePage(raw.tasks, (dto) => mapProjectTaskDto(dto)),
        supplierOffers: normalizePage(raw.supplierOffers, (dto) => mapSupplierOfferDto(dto)),
        warehouseStock: normalizePage(raw.warehouseStock, mapWarehouseStockDto),
        projectStock: normalizePage(raw.projectStock, mapProjectStockDto),
        projectRequests: normalizePage(raw.projectRequests, (dto) => mapProjectMaterialRequestDto(dto)),
        transfers: normalizePage(raw.transfers, (dto) => mapMaterialTransferDto(dto)),
      };
      const truncated = Object.keys(pages).filter((key) => pages[key].total > pages[key].items.length);
      return {
        ...Object.fromEntries(Object.entries(pages).map(([k, p]) => [k, p.items])),
        conversations,
        movement: mapMovementSuggestionsDto(raw.movement),
        truncated,
      };
    }

    case "Client":
      return {
        workRequests: normalizePage(raw.workRequests, mapWorkRequestDto),
        quotations: normalizePage(raw.quotations, (dto) => mapClientQuotationDto(dto)),
        projects: normalizePage(raw.projects, mapProjectDto),
        inspections: normalizePage(raw.inspections, (dto) => mapSiteInspectionDto(dto)),
        tasks: normalizePage(raw.tasks, (dto) => mapProjectTaskDto(dto)),
        conversations,
        complaints: normalizePage(raw.complaints, mapComplaintDto),
        payments: normalizePage(raw.payments, (dto) => mapPaymentDto(dto)),
        contacts: mapContacts(raw.contacts),
      };

    case "Engineer":
      return {
        projects: normalizePage(raw.projects, mapProjectDto),
        tasks: normalizePage(raw.tasks, (dto) => mapProjectTaskDto(dto)),
        inspections: normalizePage(raw.inspections, (dto) => mapSiteInspectionDto(dto)),
        materials: materialsPage,
        projectStock: normalizePage(raw.projectStock, mapProjectStockDto),
        projectRequests: normalizePage(raw.projectRequests, (dto) => mapProjectMaterialRequestDto(dto)),
        conversations,
        workers: normalizePage(raw.workers, mapUserAccountDto),
        engineers: normalizePage(raw.engineers, mapUserAccountDto),
        contacts: mapContacts(raw.contacts),
        complaints: normalizePage(raw.complaints, mapComplaintDto),
      };

    case "Supplier":
      return {
        companyRequests: normalizePage(raw.companyRequests, (dto) => mapCompanyMaterialRequestDto(dto)),
        supplierOffers: normalizePage(raw.supplierOffers, (dto) => mapSupplierOfferDto(dto)),
        payments: normalizePage(raw.payments, (dto) => mapPaymentDto(dto)),
        warehouses: normalizePage(raw.warehouses, mapWarehouseDto),
        materials: materialsPage,
        complaints: normalizePage(raw.complaints, mapComplaintDto),
        conversations,
        contacts: mapContacts(raw.contacts),
        catalog: raw.catalog ? raw.catalog.items : null,
      };

    case "Worker":
      return {
        assignment: mapAssignment(raw.assignment),
        conversations,
        contacts: mapContacts(raw.contacts),
        complaints: normalizePage(raw.complaints, mapComplaintDto),
      };

    default:
      return raw;
  }
}

/**
 * Loads the signed-in user's full workspace in a single `GET /api/v1/workspace` call.
 * Uses `If-None-Match` so unchanged refreshes return `304 Not Modified` (0 bytes), and caches
 * the fixed 608-material catalogue in memory for the lifetime of the session.
 */
export async function loadWorkspace(viewerUserId, options = {}) {
  return runDomainOperation({
    ...options,
    apiCall: async (http) => {
      const cachedMaterials = options.forceMaterials ? null : readCached(MATERIALS_CACHE_KEY);
      const includeMaterials = !cachedMaterials;
      const cacheKey = `workspace:raw:${viewerUserId}:${includeMaterials ? "full" : "delta"}`;
      const prev = readCached(cacheKey);
      const headers = prev?.etag ? { "If-None-Match": prev.etag } : undefined;

      const res = await http.requestWithMeta("/api/v1/workspace", {
        method: "GET",
        query: includeMaterials ? undefined : { includeMaterials: "false" },
        headers,
        signal: options.signal,
      });

      if (res.status === 304 && prev?.raw) {
        return mapWorkspacePayload(prev.raw, viewerUserId, cachedMaterials);
      }

      const raw = res.data;
      if (raw?.materials) {
        writeCached(MATERIALS_CACHE_KEY, normalizePage(raw.materials, mapMaterialDto));
      }
      if (res.etag) {
        writeCached(cacheKey, { etag: res.etag, raw });
      }
      return mapWorkspacePayload(raw, viewerUserId, readCached(MATERIALS_CACHE_KEY));
    },
  });
}
