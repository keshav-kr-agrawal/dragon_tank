// Generated from scene.json by `voqalize stage gen`. Do not edit — regenerate with:
//   voqalize stage gen scene.json --py backend/stage_gen.py --ts frontend/components/voice/scene.gen.ts
import { defineScene } from "@voqalize/stage";

/** The moves of dragon_tank, from its Stage Spec. */
export const scene = defineScene({
  "stage": 1,
  "id": "dragon_tank",
  "moves": [
    {
      "id": "core.show",
      "verb": "show",
      "class": "look",
      "args": [
        {
          "name": "target",
          "enum": [
            "Contribution",
            "Margin",
            "Monthly",
            "Break-even",
            "Price",
            "Ingredients",
            "Delivery",
            "Other costs",
            "Orders",
            "Fixed costs",
            "Offer"
          ]
        }
      ]
    },
    {
      "id": "tank.compare",
      "class": "look",
      "args": [
        {
          "name": "revision",
          "type": "integer"
        },
        {
          "name": "changed",
          "optional": true
        }
      ]
    },
    {
      "id": "tank.shock",
      "class": "reversible",
      "args": [
        {
          "name": "revision",
          "type": "integer"
        }
      ]
    },
    {
      "id": "tank.undo",
      "class": "reversible",
      "args": [
        {
          "name": "revision",
          "type": "integer"
        },
        {
          "name": "how",
          "enum": [
            "back",
            "close"
          ]
        }
      ]
    },
    {
      "id": "tank.report",
      "class": "look",
      "args": [
        {
          "name": "revision",
          "type": "integer"
        }
      ]
    }
  ]
});

export const SPEC_SHA256 = "1f9fc961f7e3b38f8fb210d700b2d623b9fe2a5c36d82f9d238e89bcd2949379";
