import type { Contact } from '../model/contact.js';
import type { Rule } from '../model/rule.js';
import type { Db } from './kit.js';
import { newId, patch, put } from './repos.js';

/** Rules and contacts management (offline-safe writes; deletes are soft so they sync to every device). */

export type RuleInput = Pick<Rule, 'label' | 'match' | 'action'> & Partial<Pick<Rule, 'priority' | 'enabled' | 'order'>>;

export function saveRule(db: Db, uid: string, input: RuleInput, existing?: Rule): Rule {
  const now = Date.now();
  const rule: Rule = {
    id: existing?.id ?? newId(db, uid, 'rules'), createdAt: existing?.createdAt ?? now, updatedAt: now, rev: (existing?.rev ?? 0) + 1,
    deletedAt: null, label: input.label.trim() || 'Rule', match: input.match, action: input.action,
    enabled: input.enabled ?? existing?.enabled ?? true, order: input.order ?? existing?.order ?? now,
    ...(input.action === 'mute' ? {} : { priority: input.priority ?? existing?.priority ?? 3 }),
  };
  put(db, uid, 'rules', rule);
  return rule;
}

export function deleteRule(db: Db, uid: string, id: string): Promise<void> {
  return patch(db, uid, 'rules', id, { deletedAt: Date.now() });
}

export type ContactInput = Pick<Contact, 'name'> & Partial<Pick<Contact, 'aliases' | 'vip' | 'handles'>>;

export function saveContact(db: Db, uid: string, input: ContactInput, existing?: Contact): Contact {
  const now = Date.now();
  const contact: Contact = {
    id: existing?.id ?? newId(db, uid, 'contacts'), createdAt: existing?.createdAt ?? now, updatedAt: now, rev: (existing?.rev ?? 0) + 1,
    deletedAt: null, name: input.name.trim(), aliases: input.aliases ?? existing?.aliases ?? [], vip: input.vip ?? existing?.vip ?? false,
    handles: input.handles ?? existing?.handles ?? { email: [], phone: [], app: {} },
  };
  put(db, uid, 'contacts', contact);
  return contact;
}

export function deleteContact(db: Db, uid: string, id: string): Promise<void> {
  return patch(db, uid, 'contacts', id, { deletedAt: Date.now() });
}
