import { catalog } from '/catalog.js'
export function registerActions(actions) {
  actions.register({
    name: 'read_snapshot',
    description: 'Read this demonstration provider’s current offers and prices. Read again every turn.',
    effect: 'read',
    availability: 'bridge',
    callerOrigins: [WORKSPACE],
    inputSchema: {type: 'object', properties: {}, additionalProperties: false},
    execute: () => ({ok:true, offers:catalog()})
  })
}
