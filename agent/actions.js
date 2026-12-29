export function registerActions(actions) {
  actions.register({
    name: 'read_snapshot',
    description: 'Read current testbed facts. Refresh before answering any question about resources, prices or plans.',
    effect: 'read',
    inputSchema: {type: 'object', properties: READ_PROPERTIES, additionalProperties: false},
    execute: args => window.labweaveRead(args)
  })
  if (!COORDINATOR) return
  actions.register({
    name: 'propose_requirements',
    description: 'Draft requirements for user review. USD cents, ISO UTC deadline, integer transfer minutes. Preserve existing values when unspecified.',
    effect: 'write',
    inputSchema: {
      type: 'object', additionalProperties: false,
      properties: {
        budget: {type: 'integer', minimum: 0},
        deadline: {type: 'string'},
        buffer: {type: 'integer', minimum: 0},
        qualification: {type: 'string'},
        objective: {type: 'string', enum: ['cost','finish']}
      },
      required: ['budget','deadline','buffer','qualification','objective']
    },
    execute: args => window.labweavePropose(args)
  })
}
