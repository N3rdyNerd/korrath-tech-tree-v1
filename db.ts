import { sb } from './supabase';
import { state } from './state';

/**
 * Fetch tech nodes and their prerequisites from the Supabase database.
 * This function populates `state.tech` with the current tech tree. If fetching
 * from the database fails, an exception will be thrown.
 */
export async function loadTech() {
  const { data: nodes, error: e1 } = await sb
    .from('tech_nodes')
    .select('id,type,tier,cost,branch,name,descr,max_instances');
  if (e1) throw e1;

  const { data: reqs, error: e2 } = await sb.from('tech_reqs').select('node_id,req_id');
  if (e2) throw e2;

  const REQS = new Map<string, string[]>();
  (reqs || []).forEach(r => {
    if (!REQS.has(r.node_id)) REQS.set(r.node_id, []);
    REQS.get(r.node_id)!.push(r.req_id);
  });

  state.tech = (nodes || []).map(n => ({
    id: n.id,
    type: n.type as 'group' | 'personal',
    tier: n.tier,
    name: n.name,
    cost: n.cost,
    branch: n.branch,
    desc: n.descr,
    req: REQS.get(n.id) || []
  }));
}