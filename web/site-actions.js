import {registerProof} from './proof-network.js'
import {query} from './audit.js'
export function registerActions(actions){
  registerProof(actions)
  for(const [name,description] of Object.entries({
    request_evidence:'Prepare a local draft for uncovered IDs. No transmission.',
    resolve_ownership:'List competing issuers for a correction draft. No transmission.',
    read_sources:'Read the three signed synthetic supplier reports and verify their provenance.',
    check_allocation:'Calculate unique numbers, missing units and duplicate IDs from signed sources.',
    get_receipt:'Read the current local simulation state, version and effect count.'
  })) actions.register({name,description,effect:'read',inputSchema:{type:'object',properties:{},additionalProperties:false},
    async execute(){return query(name)}})
}
