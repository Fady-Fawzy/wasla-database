import type { Database } from "../../config/database.js";
import type { AppEnv } from "../../config/env.js";
import { adminTypeOf, type AuthState } from "../../middleware/authenticate.js";
import { ForbiddenError } from "../../shared/errors/app-error.js";
import type { Page } from "../../shared/http/pagination.js";
import { listComplaints } from "../complaints/complaints.repository.js";
import { listInspections } from "../inspections/inspections.repository.js";
import { listMaterials, listWarehouses } from "../inventory/inventory.repository.js";
import { listProjectStock, listWarehouseStock } from "../inventory/stock.repository.js";
import { coverageFromSnapshot, loadMovementSnapshot, toPlanDto } from "../material-movement/movement.service.js";
import { listProjectMaterialRequests } from "../material-requests/project-material-requests.repository.js";
import { listMaterialTransfers } from "../material-transfers/material-transfers.repository.js";
import { listContacts, listMessagesForUser } from "../messages/messages.repository.js";
import { listPayments } from "../payments/payments.repository.js";
import { listProjects } from "../projects/projects.repository.js";
import { listQuotations } from "../quotations/quotations.repository.js";
import { listCompanyMaterialRequests } from "../supplier-offers/company-material-requests.repository.js";
import { listSupplierOffers } from "../supplier-offers/supplier-offers.repository.js";
import { listSupplierCatalogItems } from "../suppliers/catalog.routes.js";
import { listTasks } from "../tasks/tasks.repository.js";
import { listAccounts, toDirectoryDto } from "../users/account-repository.js";
import { listWorkRequests } from "../work-requests/work-requests.repository.js";
import { getOwnAssignment } from "../workers/workers.repository.js";

const EMPTY_PAGE = { items: [], total: 0 };
const EMPTY_MOVEMENT = { suggestions: [], shortages: [], awaitingDecision: [] };

async function loadAll<T>(
  fetchPage: (page: number, pageSize: number) => Promise<Page<T>>,
  pageSize = 500,
): Promise<{ items: T[]; total: number }> {
  const first = await fetchPage(1, pageSize);
  if (first.items.length >= first.total || first.items.length === 0) {
    return { items: first.items, total: first.total };
  }
  const items = [...first.items];
  for (let page = 2; items.length < first.total; page += 1) {
    const next = await fetchPage(page, pageSize);
    if (!next.items.length) break;
    items.push(...next.items);
  }
  return { items, total: first.total };
}

export interface LoadWorkspaceOptions {
  includeMaterials?: boolean;
}

/**
 * Loads the complete, role-scoped workspace payload in one request so portals avoid
 * 9–19 parallel HTTP round-trips, redundant auth queries, and duplicate movement snapshots.
 */
export async function loadRoleWorkspace(
  db: Database,
  env: AppEnv,
  auth: AuthState,
  options: LoadWorkspaceOptions = {},
) {
  const includeMaterials = options.includeMaterials !== false;

  switch (auth.role) {
    case "Administrator": {
      const adminType = adminTypeOf(auth);
      if (!adminType) {
        throw new ForbiddenError("Your administrator account type is not recognized.", "ADMIN_TYPE_UNKNOWN");
      }
      const hasOps = adminType === "super" || adminType === "general";
      const hasInv = adminType === "super" || adminType === "material";

      // Compute the movement planner snapshot ONCE and feed both projectRequests and movement.
      const snapshotPromise = hasInv ? loadMovementSnapshot(db) : Promise.resolve(null);

      const [
        users,
        projects,
        inspections,
        materials,
        warehouses,
        companyRequests,
        payments,
        complaints,
        messages,
        workRequests,
        quotations,
        tasks,
        supplierOffers,
        warehouseStock,
        projectStock,
        projectRequests,
        transfers,
        snapshot,
      ] = await Promise.all([
        loadAll((page, pageSize) => listAccounts(db, { page, pageSize })),
        loadAll((page, pageSize) => listProjects(db, { page, pageSize }, auth)),
        hasOps ? loadAll((page, pageSize) => listInspections(db, { page, pageSize }, auth)) : Promise.resolve(EMPTY_PAGE),
        includeMaterials ? listMaterials(db, { page: 1, pageSize: 1000 }) : Promise.resolve(null),
        loadAll((page, pageSize) => listWarehouses(db, { page, pageSize })),
        hasInv ? loadAll((page, pageSize) => listCompanyMaterialRequests(db, { page, pageSize }, auth)) : Promise.resolve(EMPTY_PAGE),
        loadAll((page, pageSize) => listPayments(db, { page, pageSize }, auth)),
        loadAll((page, pageSize) => listComplaints(db, { page, pageSize }, auth)),
        loadAll((page, pageSize) => listMessagesForUser(db, auth.userId, { page, pageSize })),
        hasOps ? loadAll((page, pageSize) => listWorkRequests(db, { page, pageSize }, auth)) : Promise.resolve(EMPTY_PAGE),
        hasOps ? loadAll((page, pageSize) => listQuotations(db, { page, pageSize }, auth)) : Promise.resolve(EMPTY_PAGE),
        hasOps ? loadAll((page, pageSize) => listTasks(db, { page, pageSize }, auth)) : Promise.resolve(EMPTY_PAGE),
        hasInv ? loadAll((page, pageSize) => listSupplierOffers(db, { page, pageSize }, auth)) : Promise.resolve(EMPTY_PAGE),
        hasInv ? listWarehouseStock(db, { page: 1, pageSize: 1000 }) : Promise.resolve(EMPTY_PAGE),
        hasInv ? listProjectStock(db, { page: 1, pageSize: 1000 }, auth) : Promise.resolve(EMPTY_PAGE),
        hasInv
          ? snapshotPromise.then((snap) =>
              loadAll((page, pageSize) =>
                listProjectMaterialRequests(db, { page, pageSize }, auth, snap ? coverageFromSnapshot(snap) : undefined),
              ),
            )
          : Promise.resolve(EMPTY_PAGE),
        hasInv ? loadAll((page, pageSize) => listMaterialTransfers(db, { page, pageSize })) : Promise.resolve(EMPTY_PAGE),
        snapshotPromise,
      ]);

      return {
        role: auth.role,
        users,
        projects,
        inspections,
        ...(materials ? { materials } : {}),
        warehouses,
        companyRequests,
        payments,
        complaints,
        messages,
        workRequests,
        quotations,
        tasks,
        supplierOffers,
        warehouseStock,
        projectStock,
        projectRequests,
        transfers,
        movement: snapshot ? toPlanDto(snapshot.plan) : EMPTY_MOVEMENT,
      };
    }

    case "Client": {
      const [workRequests, quotations, projects, inspections, tasks, messages, complaints, payments, contacts] =
        await Promise.all([
          loadAll((page, pageSize) => listWorkRequests(db, { page, pageSize }, auth)),
          loadAll((page, pageSize) => listQuotations(db, { page, pageSize }, auth)),
          loadAll((page, pageSize) => listProjects(db, { page, pageSize }, auth)),
          loadAll((page, pageSize) => listInspections(db, { page, pageSize }, auth)),
          loadAll((page, pageSize) => listTasks(db, { page, pageSize }, auth)),
          loadAll((page, pageSize) => listMessagesForUser(db, auth.userId, { page, pageSize })),
          loadAll((page, pageSize) => listComplaints(db, { page, pageSize }, auth)),
          loadAll((page, pageSize) => listPayments(db, { page, pageSize }, auth)),
          listContacts(db, auth),
        ]);

      return {
        role: auth.role,
        workRequests,
        quotations,
        projects,
        inspections,
        tasks,
        messages,
        complaints,
        payments,
        contacts: { items: contacts, total: contacts.length },
      };
    }

    case "Engineer": {
      const [
        projects,
        tasks,
        inspections,
        materials,
        projectStock,
        projectRequests,
        messages,
        workersRaw,
        engineersRaw,
        contacts,
        complaints,
      ] = await Promise.all([
        loadAll((page, pageSize) => listProjects(db, { page, pageSize }, auth)),
        loadAll((page, pageSize) => listTasks(db, { page, pageSize }, auth)),
        loadAll((page, pageSize) => listInspections(db, { page, pageSize }, auth)),
        includeMaterials ? listMaterials(db, { page: 1, pageSize: 1000 }) : Promise.resolve(null),
        listProjectStock(db, { page: 1, pageSize: 1000 }, auth),
        loadAll((page, pageSize) => listProjectMaterialRequests(db, { page, pageSize }, auth)),
        loadAll((page, pageSize) => listMessagesForUser(db, auth.userId, { page, pageSize })),
        loadAll((page, pageSize) => listAccounts(db, { role: "Worker", status: "Active", page, pageSize })),
        loadAll((page, pageSize) => listAccounts(db, { role: "Engineer", status: "Active", page, pageSize })),
        listContacts(db, auth),
        loadAll((page, pageSize) => listComplaints(db, { page, pageSize }, auth)),
      ]);

      return {
        role: auth.role,
        projects,
        tasks,
        inspections,
        ...(materials ? { materials } : {}),
        projectStock,
        projectRequests,
        messages,
        workers: { items: workersRaw.items.map(toDirectoryDto), total: workersRaw.total },
        engineers: { items: engineersRaw.items.map(toDirectoryDto), total: engineersRaw.total },
        contacts: { items: contacts, total: contacts.length },
        complaints,
      };
    }

    case "Supplier": {
      const [companyRequests, supplierOffers, payments, warehouses, materials, complaints, messages, contacts, catalog] =
        await Promise.all([
          loadAll((page, pageSize) => listCompanyMaterialRequests(db, { page, pageSize }, auth)),
          loadAll((page, pageSize) => listSupplierOffers(db, { page, pageSize }, auth)),
          loadAll((page, pageSize) => listPayments(db, { page, pageSize }, auth)),
          loadAll((page, pageSize) => listWarehouses(db, { page, pageSize })),
          includeMaterials ? listMaterials(db, { page: 1, pageSize: 1000 }) : Promise.resolve(null),
          loadAll((page, pageSize) => listComplaints(db, { page, pageSize }, auth)),
          loadAll((page, pageSize) => listMessagesForUser(db, auth.userId, { page, pageSize })),
          listContacts(db, auth),
          listSupplierCatalogItems(env, db, auth)
            .then((items) => ({ items }))
            .catch(() => null),
        ]);

      return {
        role: auth.role,
        companyRequests,
        supplierOffers,
        payments,
        warehouses,
        ...(materials ? { materials } : {}),
        complaints,
        messages,
        contacts: { items: contacts, total: contacts.length },
        catalog,
      };
    }

    case "Worker": {
      const [assignment, messages, contacts, complaints] = await Promise.all([
        getOwnAssignment(db, auth.userId),
        loadAll((page, pageSize) => listMessagesForUser(db, auth.userId, { page, pageSize })),
        listContacts(db, auth),
        loadAll((page, pageSize) => listComplaints(db, { page, pageSize }, auth)),
      ]);

      return {
        role: auth.role,
        assignment,
        messages,
        contacts: { items: contacts, total: contacts.length },
        complaints,
      };
    }
  }
}
