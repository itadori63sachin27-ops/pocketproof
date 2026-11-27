import { Repository } from '../data/repository';

export type OfflineActionType =
  | 'CREATE_EXPENSE'
  | 'UPDATE_EXPENSE'
  | 'DELETE_EXPENSE'
  | 'CREATE_GROUP'
  | 'SETTLE_SPLIT';

export interface OfflineAction {
  id: string; // unique client action ID
  type: OfflineActionType;
  timestamp: string; // ISO string
  payload: any;
  retryCount: number;
}

const STORAGE_KEY = 'pocketproof_offline_sync_queue_v1';

export class OfflineQueue {
  private static getQueue(): OfflineAction[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      return JSON.parse(raw);
    } catch (err) {
      console.warn('Failed to parse offline queue:', err);
      return [];
    }
  }

  private static saveQueue(queue: OfflineAction[]): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(queue));
    } catch (err) {
      console.error('Failed to save offline queue:', err);
    }
  }

  public static enqueue(type: OfflineActionType, payload: any): OfflineAction {
    const action: OfflineAction = {
      id: `act_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      type,
      timestamp: new Date().toISOString(),
      payload,
      retryCount: 0,
    };

    const queue = this.getQueue();
    queue.push(action);
    this.saveQueue(queue);
    return action;
  }

  public static getPending(): OfflineAction[] {
    return this.getQueue();
  }

  public static getPendingCount(): number {
    return this.getQueue().length;
  }

  public static remove(actionId: string): void {
    const queue = this.getQueue().filter(a => a.id !== actionId);
    this.saveQueue(queue);
  }

  public static async processQueue(repository: Repository): Promise<{ synced: number; failed: number }> {
    const queue = this.getQueue();
    if (queue.length === 0) return { synced: 0, failed: 0 };

    let synced = 0;
    let failed = 0;
    const remaining: OfflineAction[] = [];

    for (const action of queue) {
      try {
        switch (action.type) {
          case 'CREATE_EXPENSE': {
            // Restore BigInt on amount_paise if serialized as string
            const exp = { ...action.payload };
            if (typeof exp.amount_paise === 'string') {
              exp.amount_paise = BigInt(exp.amount_paise);
            }
            await repository.addExpense(exp);
            break;
          }
          case 'UPDATE_EXPENSE': {
            const updates = { ...action.payload.updates };
            if (updates.amount_paise && typeof updates.amount_paise === 'string') {
              updates.amount_paise = BigInt(updates.amount_paise);
            }
            await repository.updateExpense(action.payload.id, updates);
            break;
          }
          case 'DELETE_EXPENSE': {
            await repository.deleteExpense(action.payload.id);
            break;
          }
          case 'CREATE_GROUP': {
            await repository.createGroup(action.payload.group, action.payload.members);
            break;
          }
          case 'SETTLE_SPLIT': {
            await repository.settleSplit(action.payload.splitId, action.payload.settledOn);
            break;
          }
        }
        synced++;
      } catch (err) {
        console.error(`Failed to sync offline action ${action.id}:`, err);
        action.retryCount = (action.retryCount || 0) + 1;
        failed++;
        // Keep in queue if retry count < 5
        if (action.retryCount < 5) {
          remaining.push(action);
        }
      }
    }

    this.saveQueue(remaining);
    return { synced, failed };
  }

  public static isOnline(): boolean {
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  }
}
