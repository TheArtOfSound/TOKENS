// Generated from collector/schema/canonical-snapshot.schema.json. Keep in lockstep.
export default {
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://ledger.imagineqira.com/schema/canonical-snapshot-2.0.0.json",
  "title": "TOKENS Published Usage Snapshot",
  "description": "Public, sanitized snapshot published as public/data/latest.json. Constructed by the allowlist publication transform. Schema version 2.0.0.",
  "type": "object",
  "additionalProperties": false,
  "required": [
    "generatedAt",
    "timezone",
    "source",
    "collectorVersion",
    "isSampleData",
    "totals",
    "providers",
    "daily",
    "qiraProjects",
    "scanner",
    "warnings",
    "measurement",
    "privacy",
    "verification",
    "sourceOfTruth",
    "providerConfidence"
  ],
  "properties": {
    "generatedAt": {
      "type": "string",
      "pattern": "^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}"
    },
    "timezone": {
      "type": "string",
      "maxLength": 64
    },
    "source": {
      "enum": [
        "sample",
        "local_mac_sanitized_ccusage"
      ]
    },
    "collectorVersion": {
      "type": "string",
      "maxLength": 20
    },
    "isSampleData": {
      "type": "boolean"
    },
    "totals": {
      "$ref": "#/$defs/metrics"
    },
    "providers": {
      "type": "object",
      "propertyNames": {
        "type": "string",
        "pattern": "^[a-z][a-z0-9_-]{0,39}$"
      },
      "additionalProperties": {
        "$ref": "#/$defs/provider"
      }
    },
    "daily": {
      "type": "array",
      "items": {
        "$ref": "#/$defs/daily"
      }
    },
    "qiraProjects": {
      "type": "array",
      "items": {
        "$ref": "#/$defs/project"
      }
    },
    "scanner": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "rootsChecked",
        "allowlistedProjects",
        "foundProjects",
        "privacyMode"
      ],
      "properties": {
        "rootsChecked": {
          "type": "integer",
          "minimum": 0
        },
        "allowlistedProjects": {
          "type": "integer",
          "minimum": 0
        },
        "foundProjects": {
          "type": "integer",
          "minimum": 0
        },
        "privacyMode": {
          "const": "allowlist_no_paths"
        }
      }
    },
    "warnings": {
      "type": "array",
      "items": {
        "type": "string",
        "maxLength": 200
      }
    },
    "measurement": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "classes",
        "exactTotalTokens",
        "estimatedOnly",
        "note"
      ],
      "properties": {
        "classes": {
          "type": "object",
          "additionalProperties": {
            "type": "object",
            "additionalProperties": false,
            "required": [
              "measurementClass",
              "confidence",
              "method"
            ],
            "properties": {
              "measurementClass": {
                "enum": [
                  "provider_reported",
                  "application_reported",
                  "collector_derived",
                  "tokenizer_estimated",
                  "user_submitted"
                ]
              },
              "confidence": {
                "enum": [
                  "high",
                  "medium",
                  "low"
                ]
              },
              "method": {
                "type": "string",
                "maxLength": 300
              }
            }
          }
        },
        "exactTotalTokens": {
          "type": "integer",
          "minimum": 0
        },
        "estimatedOnly": {
          "type": "object",
          "additionalProperties": false,
          "required": [
            "costUsd",
            "costMicroUsd"
          ],
          "properties": {
            "costUsd": {
              "type": [
                "number",
                "null"
              ]
            },
            "costMicroUsd": {
              "type": [
                "integer",
                "null"
              ]
            }
          }
        },
        "note": {
          "type": "string",
          "maxLength": 400
        }
      }
    },
    "privacy": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "rawContentPersisted",
        "allowlistPublication",
        "eligibleForAggregateSync",
        "fieldsPublished",
        "fieldsWithheld",
        "sourcesDisabled"
      ],
      "properties": {
        "rawContentPersisted": {
          "const": false
        },
        "allowlistPublication": {
          "const": true
        },
        "eligibleForAggregateSync": {
          "type": "boolean"
        },
        "fieldsPublished": {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        "fieldsWithheld": {
          "type": "array",
          "items": {
            "type": "string"
          }
        },
        "sourcesDisabled": {
          "type": "array",
          "items": {
            "type": "string"
          }
        }
      }
    },
    "imported": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "note",
        "totalTokens",
        "sources"
      ],
      "properties": {
        "note": {
          "type": "string"
        },
        "totalTokens": {
          "type": "number"
        },
        "sources": {
          "type": "array",
          "items": {
            "type": "object",
            "additionalProperties": false,
            "required": [
              "label",
              "format",
              "measurementClass",
              "confidence",
              "events",
              "totalTokens",
              "firstDate",
              "lastDate",
              "models"
            ],
            "properties": {
              "label": {
                "type": "string"
              },
              "format": {
                "type": "string"
              },
              "measurementClass": {
                "type": "string",
                "enum": [
                  "user_submitted"
                ]
              },
              "confidence": {
                "type": "string",
                "enum": [
                  "low",
                  "medium",
                  "high"
                ]
              },
              "events": {
                "type": "number"
              },
              "totalTokens": {
                "type": "number"
              },
              "firstDate": {
                "type": [
                  "string",
                  "null"
                ]
              },
              "lastDate": {
                "type": [
                  "string",
                  "null"
                ]
              },
              "models": {
                "type": "array",
                "items": {
                  "type": "string"
                }
              }
            }
          }
        }
      }
    },
    "profile": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "identity",
        "activity",
        "work",
        "opportunity",
        "efficiency",
        "verification",
        "note"
      ],
      "properties": {
        "identity": {
          "type": "object",
          "additionalProperties": false,
          "required": [
            "displayName",
            "headline",
            "pronouns",
            "location",
            "bio",
            "availability",
            "workCategories",
            "openTo",
            "links",
            "avatarUrl",
            "contact",
            "identityProofs"
          ],
          "properties": {
            "displayName": {
              "type": "string",
              "maxLength": 60
            },
            "headline": {
              "type": "string",
              "maxLength": 120
            },
            "pronouns": {
              "type": [
                "string",
                "null"
              ],
              "maxLength": 24
            },
            "location": {
              "type": [
                "string",
                "null"
              ],
              "maxLength": 60
            },
            "bio": {
              "type": [
                "string",
                "null"
              ],
              "maxLength": 600
            },
            "availability": {
              "type": [
                "string",
                "null"
              ],
              "maxLength": 160
            },
            "workCategories": {
              "type": "array",
              "items": {
                "type": "string",
                "maxLength": 40
              }
            },
            "openTo": {
              "type": "array",
              "items": {
                "type": "string",
                "maxLength": 40
              }
            },
            "links": {
              "type": "array",
              "items": {
                "type": "object",
                "additionalProperties": false,
                "required": [
                  "label",
                  "url"
                ],
                "properties": {
                  "label": {
                    "type": "string",
                    "maxLength": 40
                  },
                  "url": {
                    "type": "string",
                    "pattern": "^https://"
                  }
                }
              }
            },
            "avatarUrl": {
              "type": [
                "string",
                "null"
              ],
              "pattern": "^https://"
            },
            "contact": {
              "type": [
                "object",
                "null"
              ],
              "additionalProperties": false,
              "required": [
                "label",
                "href"
              ],
              "properties": {
                "label": {
                  "type": "string",
                  "maxLength": 40
                },
                "href": {
                  "type": "string",
                  "pattern": "^(https://|mailto:)"
                }
              }
            },
            "identityProofs": {
              "type": "array",
              "items": {
                "type": "object",
                "additionalProperties": false,
                "required": [
                  "type",
                  "handle",
                  "gistId"
                ],
                "properties": {
                  "type": {
                    "type": "string"
                  },
                  "handle": {
                    "type": "string",
                    "maxLength": 40
                  },
                  "gistId": {
                    "type": "string",
                    "maxLength": 64
                  }
                }
              }
            }
          }
        },
        "activity": {
          "type": "object",
          "additionalProperties": false,
          "required": [
            "referenceDate",
            "activeDays",
            "firstActiveDate",
            "lastActiveDate",
            "spanDays",
            "activeDaysLast30",
            "activeDaysLast90",
            "currentStreakDays",
            "longestStreakDays",
            "toolsUsed",
            "modelsUsed",
            "projectsActive"
          ],
          "properties": {
            "referenceDate": {
              "type": "string",
              "pattern": "^\\d{4}-\\d{2}-\\d{2}$"
            },
            "activeDays": {
              "type": "integer",
              "minimum": 0
            },
            "firstActiveDate": {
              "type": [
                "string",
                "null"
              ],
              "pattern": "^\\d{4}-\\d{2}-\\d{2}$"
            },
            "lastActiveDate": {
              "type": [
                "string",
                "null"
              ],
              "pattern": "^\\d{4}-\\d{2}-\\d{2}$"
            },
            "spanDays": {
              "type": "integer",
              "minimum": 0
            },
            "activeDaysLast30": {
              "type": "integer",
              "minimum": 0
            },
            "activeDaysLast90": {
              "type": "integer",
              "minimum": 0
            },
            "currentStreakDays": {
              "type": "integer",
              "minimum": 0
            },
            "longestStreakDays": {
              "type": "integer",
              "minimum": 0
            },
            "toolsUsed": {
              "type": "array",
              "items": {
                "type": "string",
                "maxLength": 40
              }
            },
            "modelsUsed": {
              "type": "array",
              "items": {
                "type": "string",
                "maxLength": 80
              }
            },
            "projectsActive": {
              "type": "integer",
              "minimum": 0
            }
          }
        },
        "work": {
          "type": "object",
          "additionalProperties": false,
          "required": [
            "artifacts",
            "outcomes",
            "collectorObserved",
            "totalArtifacts",
            "totalOutcomes"
          ],
          "properties": {
            "artifacts": {
              "type": "array",
              "items": {
                "type": "object",
                "additionalProperties": false,
                "required": [
                  "type",
                  "title",
                  "description",
                  "url",
                  "period",
                  "linkedProject",
                  "verification",
                  "basis"
                ],
                "properties": {
                  "type": {
                    "enum": [
                      "repository",
                      "deployment",
                      "publication",
                      "case_study",
                      "evaluation",
                      "research"
                    ]
                  },
                  "title": {
                    "type": "string",
                    "maxLength": 100
                  },
                  "description": {
                    "type": "string",
                    "maxLength": 300
                  },
                  "url": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "pattern": "^https://"
                  },
                  "period": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "maxLength": 40
                  },
                  "linkedProject": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "maxLength": 60
                  },
                  "verification": {
                    "enum": [
                      "collector_observed",
                      "link_provided",
                      "self_reported"
                    ]
                  },
                  "basis": {
                    "type": "string",
                    "maxLength": 300
                  }
                }
              }
            },
            "outcomes": {
              "type": "array",
              "items": {
                "type": "object",
                "additionalProperties": false,
                "required": [
                  "title",
                  "description",
                  "metric",
                  "period",
                  "verification",
                  "basis"
                ],
                "properties": {
                  "title": {
                    "type": "string",
                    "maxLength": 100
                  },
                  "description": {
                    "type": "string",
                    "maxLength": 300
                  },
                  "metric": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "maxLength": 80
                  },
                  "period": {
                    "type": [
                      "string",
                      "null"
                    ],
                    "maxLength": 40
                  },
                  "verification": {
                    "const": "self_reported"
                  },
                  "basis": {
                    "type": "string",
                    "maxLength": 300
                  }
                }
              }
            },
            "collectorObserved": {
              "type": "integer",
              "minimum": 0
            },
            "totalArtifacts": {
              "type": "integer",
              "minimum": 0
            },
            "totalOutcomes": {
              "type": "integer",
              "minimum": 0
            }
          }
        },
        "verification": {
          "type": "array",
          "items": {
            "type": "object",
            "additionalProperties": false,
            "required": [
              "label",
              "status",
              "basis"
            ],
            "properties": {
              "label": {
                "type": "string",
                "maxLength": 60
              },
              "status": {
                "enum": [
                  "verified",
                  "reported",
                  "self_submitted",
                  "unverified",
                  "pending"
                ]
              },
              "basis": {
                "type": "string",
                "maxLength": 300
              }
            }
          }
        },
        "note": {
          "type": "string",
          "maxLength": 400
        },
        "opportunity": {
          "type": "object",
          "additionalProperties": false,
          "required": [
            "engagementTypes",
            "compensation",
            "typicalProjectSize",
            "workArrangement",
            "timezone",
            "responseTime",
            "computeCostRange",
            "note"
          ],
          "properties": {
            "engagementTypes": {
              "type": "array",
              "items": {
                "type": "string",
                "maxLength": 40
              }
            },
            "compensation": {
              "type": [
                "string",
                "null"
              ],
              "maxLength": 80
            },
            "typicalProjectSize": {
              "type": [
                "string",
                "null"
              ],
              "maxLength": 60
            },
            "workArrangement": {
              "type": [
                "string",
                "null"
              ],
              "maxLength": 60
            },
            "timezone": {
              "type": [
                "string",
                "null"
              ],
              "maxLength": 60
            },
            "responseTime": {
              "type": [
                "string",
                "null"
              ],
              "maxLength": 60
            },
            "computeCostRange": {
              "type": [
                "string",
                "null"
              ],
              "maxLength": 80
            },
            "note": {
              "type": "string",
              "maxLength": 300
            }
          }
        },
        "efficiency": {
          "type": "object",
          "additionalProperties": false,
          "required": [
            "cachedSharePct",
            "freshSharePct",
            "outputSharePct",
            "avgTokensPerActiveDay",
            "note"
          ],
          "properties": {
            "cachedSharePct": {
              "type": [
                "number",
                "null"
              ]
            },
            "freshSharePct": {
              "type": [
                "number",
                "null"
              ]
            },
            "outputSharePct": {
              "type": [
                "number",
                "null"
              ]
            },
            "avgTokensPerActiveDay": {
              "type": [
                "number",
                "null"
              ]
            },
            "note": {
              "type": "string",
              "maxLength": 300
            }
          }
        },
        "practice": {
          "type": "object",
          "additionalProperties": false,
          "description": "Self-declared agent-operation practice: efficiency architecture, context injection, problem focus, leverage. Never collector-measured.",
          "required": [
            "tokenEfficiencyArchitecture",
            "contextInjectionSystems",
            "problemFocus",
            "leveragePatterns",
            "operatingCostNote",
            "valueDeliveredNote",
            "verification",
            "note"
          ],
          "properties": {
            "tokenEfficiencyArchitecture": {
              "type": "array",
              "maxItems": 12,
              "items": {
                "type": "string",
                "maxLength": 160
              }
            },
            "contextInjectionSystems": {
              "type": "array",
              "maxItems": 12,
              "items": {
                "type": "string",
                "maxLength": 160
              }
            },
            "problemFocus": {
              "type": "array",
              "maxItems": 12,
              "items": {
                "type": "string",
                "maxLength": 160
              }
            },
            "leveragePatterns": {
              "type": "array",
              "maxItems": 12,
              "items": {
                "type": "string",
                "maxLength": 160
              }
            },
            "operatingCostNote": {
              "type": [
                "string",
                "null"
              ],
              "maxLength": 300
            },
            "valueDeliveredNote": {
              "type": [
                "string",
                "null"
              ],
              "maxLength": 400
            },
            "verification": {
              "const": "self_reported"
            },
            "note": {
              "type": "string",
              "maxLength": 400
            }
          }
        }
      }
    },
    "verification": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "schemaVersion",
        "canonicalSchemaVersion",
        "snapshotSha256",
        "rawLogsPublished",
        "gitCommit",
        "proves"
      ],
      "properties": {
        "schemaVersion": {
          "type": "string"
        },
        "canonicalSchemaVersion": {
          "type": "string"
        },
        "snapshotSha256": {
          "type": [
            "string",
            "null"
          ],
          "pattern": "^[a-f0-9]{64}$"
        },
        "rawLogsPublished": {
          "const": false
        },
        "gitCommit": {
          "type": [
            "string",
            "null"
          ]
        },
        "proves": {
          "type": "string"
        }
      }
    },
    "claimAuthority": {
      "type": "object",
      "additionalProperties": false,
      "description": "Claim-bounded evidence ladder: signal → provenance → allowed/excluded claims → confidence → limitations. Optional on historical snapshots; always emitted by collector ≥0.4.",
      "required": [
        "model",
        "combinedAuthorityRule",
        "universalNonClaims",
        "tierOrder",
        "signals",
        "note"
      ],
      "properties": {
        "model": {
          "type": "string",
          "maxLength": 120
        },
        "combinedAuthorityRule": {
          "type": "string",
          "maxLength": 400
        },
        "universalNonClaims": {
          "type": "array",
          "maxItems": 20,
          "items": {
            "type": "string",
            "maxLength": 40
          }
        },
        "tierOrder": {
          "type": "array",
          "maxItems": 12,
          "items": {
            "type": "string",
            "maxLength": 40
          }
        },
        "signals": {
          "type": "array",
          "maxItems": 24,
          "items": {
            "type": "object",
            "additionalProperties": false,
            "required": [
              "signalType",
              "provenance",
              "tier",
              "allowedClaims",
              "excludedClaims",
              "confidence",
              "limitations",
              "badgeLabel",
              "present",
              "explains"
            ],
            "properties": {
              "signalType": {
                "type": "string",
                "maxLength": 60
              },
              "provenance": {
                "type": "string",
                "maxLength": 80
              },
              "tier": {
                "type": "string",
                "maxLength": 40
              },
              "allowedClaims": {
                "type": "array",
                "maxItems": 12,
                "items": {
                  "type": "string",
                  "maxLength": 40
                }
              },
              "excludedClaims": {
                "type": "array",
                "maxItems": 20,
                "items": {
                  "type": "string",
                  "maxLength": 40
                }
              },
              "confidence": {
                "enum": [
                  "high",
                  "medium",
                  "low"
                ]
              },
              "limitations": {
                "type": "array",
                "maxItems": 8,
                "items": {
                  "type": "string",
                  "maxLength": 120
                }
              },
              "badgeLabel": {
                "type": "string",
                "maxLength": 60
              },
              "present": {
                "type": "boolean"
              },
              "explains": {
                "type": "string",
                "maxLength": 400
              }
            }
          }
        },
        "note": {
          "type": "string",
          "maxLength": 500
        }
      }
    },
    "signature": {
      "type": "object",
      "required": [
        "signatureVersion",
        "algorithm",
        "publicKey",
        "keyId",
        "issuedAt",
        "nonce",
        "scope",
        "canonicalizationSpec",
        "payloadSha256",
        "signature",
        "proves",
        "doesNotProve"
      ],
      "additionalProperties": false,
      "properties": {
        "signatureVersion": {
          "type": "string"
        },
        "algorithm": {
          "const": "ed25519"
        },
        "publicKey": {
          "type": "string"
        },
        "keyId": {
          "type": "string"
        },
        "issuedAt": {
          "type": "string"
        },
        "nonce": {
          "type": "string"
        },
        "scope": {
          "const": "published_snapshot"
        },
        "canonicalizationSpec": {
          "type": "string"
        },
        "payloadSha256": {
          "type": "string",
          "pattern": "^[a-f0-9]{64}$"
        },
        "signature": {
          "type": "string"
        },
        "proves": {
          "type": "string"
        },
        "doesNotProve": {
          "type": "array",
          "items": {
            "type": "string"
          }
        }
      }
    },
    "sourceOfTruth": {
      "enum": [
        "event_ledger",
        "ccusage_aggregate"
      ]
    },
    "providerConfidence": {
      "type": "object",
      "additionalProperties": {
        "type": "object",
        "additionalProperties": false,
        "required": [
          "confidence",
          "note"
        ],
        "properties": {
          "confidence": {
            "enum": [
              "high",
              "medium"
            ]
          },
          "note": {
            "type": "string",
            "maxLength": 400
          }
        }
      }
    },
    "integrity": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "checks",
        "flags",
        "note"
      ],
      "properties": {
        "checks": {
          "type": "array",
          "items": {
            "type": "object",
            "additionalProperties": false,
            "required": [
              "name",
              "status",
              "detail"
            ],
            "properties": {
              "name": {
                "type": "string"
              },
              "status": {
                "type": "string",
                "enum": [
                  "ok",
                  "flag"
                ]
              },
              "detail": {
                "type": "string"
              }
            }
          }
        },
        "flags": {
          "type": "number"
        },
        "note": {
          "type": "string"
        }
      }
    },
    "telemetry": {
      "type": "object",
      "additionalProperties": false,
      "description": "Sanitized agent-operation telemetry hierarchy (counts + timing). No prompts, paths, or raw session ids.",
      "required": [
        "measurementClass",
        "confidence",
        "totalEvents",
        "hierarchy",
        "sessions",
        "note",
        "limitations",
        "doesNotEstablish"
      ],
      "properties": {
        "measurementClass": {
          "const": "collector_derived"
        },
        "confidence": {
          "enum": [
            "medium",
            "low"
          ]
        },
        "totalEvents": {
          "type": "integer",
          "minimum": 0
        },
        "hierarchy": {
          "type": "array",
          "maxItems": 8,
          "items": {
            "type": "object",
            "additionalProperties": false,
            "required": [
              "provider",
              "events",
              "sessions",
              "totalTokens",
              "models"
            ],
            "properties": {
              "provider": {
                "type": "string",
                "maxLength": 40
              },
              "events": {
                "type": "integer",
                "minimum": 0
              },
              "sessions": {
                "type": "integer",
                "minimum": 0
              },
              "totalTokens": {
                "type": "integer",
                "minimum": 0
              },
              "models": {
                "type": "array",
                "maxItems": 24,
                "items": {
                  "type": "object",
                  "additionalProperties": false,
                  "required": [
                    "model",
                    "events",
                    "sessions",
                    "totalTokens"
                  ],
                  "properties": {
                    "model": {
                      "type": "string",
                      "maxLength": 80
                    },
                    "events": {
                      "type": "integer",
                      "minimum": 0
                    },
                    "sessions": {
                      "type": "integer",
                      "minimum": 0
                    },
                    "totalTokens": {
                      "type": "integer",
                      "minimum": 0
                    }
                  }
                }
              }
            }
          }
        },
        "sessions": {
          "type": "object",
          "additionalProperties": false,
          "required": [
            "distinctSessions",
            "eventsWithoutSession",
            "medianEventsPerSession",
            "p95EventsPerSession",
            "maxEventsPerSession",
            "medianInterEventSeconds"
          ],
          "properties": {
            "distinctSessions": {
              "type": "integer",
              "minimum": 0
            },
            "eventsWithoutSession": {
              "type": "integer",
              "minimum": 0
            },
            "medianEventsPerSession": {
              "type": [
                "integer",
                "null"
              ]
            },
            "p95EventsPerSession": {
              "type": [
                "integer",
                "null"
              ]
            },
            "maxEventsPerSession": {
              "type": [
                "integer",
                "null"
              ]
            },
            "medianInterEventSeconds": {
              "type": [
                "integer",
                "null"
              ]
            }
          }
        },
        "note": {
          "type": "string",
          "maxLength": 500
        },
        "limitations": {
          "type": "array",
          "maxItems": 8,
          "items": {
            "type": "string",
            "maxLength": 240
          }
        },
        "doesNotEstablish": {
          "type": "array",
          "maxItems": 12,
          "items": {
            "type": "string",
            "maxLength": 60
          }
        }
      }
    },
    "durability": {
      "type": "object",
      "additionalProperties": false,
      "description": "Post-merge durability evidence when measured — never a quality score.",
      "required": [
        "note",
        "doesNotEstablish",
        "projects"
      ],
      "properties": {
        "note": {
          "type": "string",
          "maxLength": 500
        },
        "doesNotEstablish": {
          "type": "array",
          "maxItems": 12,
          "items": {
            "type": "string",
            "maxLength": 40
          }
        },
        "projects": {
          "type": "array",
          "maxItems": 40,
          "items": {
            "type": "object",
            "additionalProperties": false,
            "required": [
              "projectName",
              "linkedArtifact",
              "measurementClass",
              "note",
              "limitations",
              "windows"
            ],
            "properties": {
              "projectName": {
                "type": "string",
                "maxLength": 60
              },
              "linkedArtifact": {
                "type": [
                  "string",
                  "null"
                ],
                "maxLength": 100
              },
              "measurementClass": {
                "enum": [
                  "collector_observed_git",
                  "unavailable"
                ]
              },
              "note": {
                "type": "string",
                "maxLength": 300
              },
              "limitations": {
                "type": "array",
                "maxItems": 8,
                "items": {
                  "type": "string",
                  "maxLength": 200
                }
              },
              "windows": {
                "type": "array",
                "maxItems": 8,
                "items": {
                  "type": "object",
                  "additionalProperties": false,
                  "required": [
                    "window",
                    "days",
                    "introducedLines",
                    "remainingLines",
                    "remainingPct",
                    "reverts",
                    "correctiveCommits",
                    "hotfixes",
                    "bugLinkedFollowUps",
                    "failedCiAfterMerge",
                    "filesReopened",
                    "summary"
                  ],
                  "properties": {
                    "window": {
                      "enum": [
                        "24h",
                        "7d",
                        "30d",
                        "90d"
                      ]
                    },
                    "days": {
                      "type": "integer"
                    },
                    "introducedLines": {
                      "type": "integer"
                    },
                    "remainingLines": {
                      "type": "integer"
                    },
                    "remainingPct": {
                      "type": [
                        "number",
                        "null"
                      ]
                    },
                    "reverts": {
                      "type": "integer"
                    },
                    "correctiveCommits": {
                      "type": "integer"
                    },
                    "hotfixes": {
                      "type": "integer"
                    },
                    "bugLinkedFollowUps": {
                      "type": "integer"
                    },
                    "failedCiAfterMerge": {
                      "type": "integer"
                    },
                    "filesReopened": {
                      "type": "integer"
                    },
                    "summary": {
                      "type": "string",
                      "maxLength": 400
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  },
  "$defs": {
    "metrics": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "inputTokens",
        "outputTokens",
        "cacheCreationTokens",
        "cacheReadTokens",
        "cachedTokens",
        "freshTokens",
        "totalTokens",
        "estimatedCostUsd"
      ],
      "properties": {
        "inputTokens": {
          "type": "integer",
          "minimum": 0
        },
        "outputTokens": {
          "type": "integer",
          "minimum": 0
        },
        "cacheCreationTokens": {
          "type": "integer",
          "minimum": 0
        },
        "cacheReadTokens": {
          "type": "integer",
          "minimum": 0
        },
        "cachedTokens": {
          "type": "integer",
          "minimum": 0
        },
        "freshTokens": {
          "type": "integer",
          "minimum": 0
        },
        "totalTokens": {
          "type": "integer",
          "minimum": 0
        },
        "estimatedCostUsd": {
          "type": [
            "number",
            "null"
          ],
          "minimum": 0
        }
      }
    },
    "provider": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "provider",
        "displayName",
        "models",
        "inputTokens",
        "outputTokens",
        "cacheCreationTokens",
        "cacheReadTokens",
        "cachedTokens",
        "freshTokens",
        "totalTokens",
        "estimatedCostUsd"
      ],
      "properties": {
        "provider": {
          "type": "string",
          "pattern": "^[a-z][a-z0-9_-]{0,39}$"
        },
        "displayName": {
          "type": "string",
          "maxLength": 40
        },
        "models": {
          "type": "array",
          "items": {
            "type": "string",
            "pattern": "^[a-zA-Z0-9._:-]{2,80}$"
          }
        },
        "inputTokens": {
          "type": "integer",
          "minimum": 0
        },
        "outputTokens": {
          "type": "integer",
          "minimum": 0
        },
        "cacheCreationTokens": {
          "type": "integer",
          "minimum": 0
        },
        "cacheReadTokens": {
          "type": "integer",
          "minimum": 0
        },
        "cachedTokens": {
          "type": "integer",
          "minimum": 0
        },
        "freshTokens": {
          "type": "integer",
          "minimum": 0
        },
        "totalTokens": {
          "type": "integer",
          "minimum": 0
        },
        "estimatedCostUsd": {
          "type": [
            "number",
            "null"
          ],
          "minimum": 0
        }
      }
    },
    "daily": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "date",
        "provider",
        "displayName",
        "models",
        "inputTokens",
        "outputTokens",
        "cacheCreationTokens",
        "cacheReadTokens",
        "cachedTokens",
        "freshTokens",
        "totalTokens",
        "estimatedCostUsd"
      ],
      "properties": {
        "date": {
          "type": "string",
          "pattern": "^\\d{4}-\\d{2}-\\d{2}$"
        },
        "provider": {
          "type": "string",
          "pattern": "^[a-z][a-z0-9_-]{0,39}$"
        },
        "displayName": {
          "type": "string",
          "maxLength": 40
        },
        "models": {
          "type": "array",
          "items": {
            "type": "string",
            "pattern": "^[a-zA-Z0-9._:-]{2,80}$"
          }
        },
        "inputTokens": {
          "type": "integer",
          "minimum": 0
        },
        "outputTokens": {
          "type": "integer",
          "minimum": 0
        },
        "cacheCreationTokens": {
          "type": "integer",
          "minimum": 0
        },
        "cacheReadTokens": {
          "type": "integer",
          "minimum": 0
        },
        "cachedTokens": {
          "type": "integer",
          "minimum": 0
        },
        "freshTokens": {
          "type": "integer",
          "minimum": 0
        },
        "totalTokens": {
          "type": "integer",
          "minimum": 0
        },
        "estimatedCostUsd": {
          "type": [
            "number",
            "null"
          ],
          "minimum": 0
        }
      }
    },
    "project": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "name",
        "category",
        "status",
        "description",
        "found",
        "stack",
        "scripts",
        "fileCounts",
        "lastModified",
        "scannerWarnings"
      ],
      "properties": {
        "name": {
          "type": "string",
          "maxLength": 60
        },
        "category": {
          "type": "string",
          "maxLength": 40
        },
        "status": {
          "type": "string",
          "maxLength": 40
        },
        "publicUrl": {
          "type": "string",
          "pattern": "^https://"
        },
        "description": {
          "type": "string",
          "maxLength": 400
        },
        "found": {
          "type": "boolean"
        },
        "git": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "branch": {
              "type": [
                "string",
                "null"
              ],
              "maxLength": 80
            },
            "commit": {
              "type": [
                "string",
                "null"
              ],
              "maxLength": 60
            },
            "changedFiles": {
              "type": [
                "integer",
                "null"
              ],
              "minimum": 0
            }
          }
        },
        "stack": {
          "type": "array",
          "items": {
            "type": "string",
            "maxLength": 40
          }
        },
        "scripts": {
          "type": "array",
          "items": {
            "type": "string",
            "maxLength": 60
          }
        },
        "fileCounts": {
          "type": "object",
          "additionalProperties": {
            "type": "integer",
            "minimum": 0
          }
        },
        "lastModified": {
          "type": [
            "string",
            "null"
          ]
        },
        "scannerWarnings": {
          "type": "array",
          "items": {
            "type": "string",
            "maxLength": 200
          }
        }
      }
    }
  }
};
