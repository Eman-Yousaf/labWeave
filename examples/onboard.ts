// Standalone SDK rehearsal. No network, runtime authorization or real institutions.
import {normalize,solve,verify,certificate,checkCertificate,type Offer} from '../engine/index.ts'
import {fixture,base,at} from '../benchmarks/scenarios.ts'
import assert from 'node:assert/strict'

const confirmed={...base,qualification:'Laser-L3'}
const initial=fixture()
const conflict=solve(confirmed,initial)
assert.deepEqual(conflict.conflicts,['qualification'])

// This trusted configuration is separate from the provider's data.
const provider={origin:'https://supervision.example',role:'tech'} as const
const additional:Offer={
 providerOrigin:'https://supervision.example',offerId:'cover-2',version:1,
 capability:'tech',qualification:'Laser-L3',format:'',
 start:at(590),end:at(670),amountMinor:1400,currency:'USD',
 expiresAt:at(500),retrievedAt:new Date().toISOString()
}
const accepted=normalize(additional,provider.origin)
assert.equal(accepted.capability,provider.role)
const evidence=[...initial,accepted]
const repaired=solve(confirmed,evidence)
assert.equal(repaired.status,'VERIFIED')
assert.equal(repaired.selected[1].offerId,'cover-2')
assert.equal(repaired.cost,7900)
assert.ok(verify(confirmed,evidence,repaired.selected).ok)
const record=await certificate(confirmed,evidence,repaired.selected)
assert.ok((await checkCertificate(record)).fresh)
console.log(JSON.stringify(record,null,2))
