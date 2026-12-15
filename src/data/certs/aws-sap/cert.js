/**
 * AWS Certified Solutions Architect - Professional (SAP-C03) — exam blueprint.
 *
 * Everything about this certification lives in this folder: the blueprint here,
 * question packs in ./questions/, flashcard packs in ./flashcards/. Nothing
 * outside the folder needs editing — the content index is generated from it.
 *
 * blueprintVerified: flip to true only after checking domains and weights
 * against blueprintSource. `npm run validate` warns while it is false.
 */
export default {
  "id": "aws-sap",
  "provider": "AWS",
  "code": "SAP-C03",
  "title": "AWS Certified Solutions Architect - Professional",
  "category": "Cloud Engineering",
  "tier": "professional",
  "status": "live",
  "priority": null,
  "badgeClass": "badge-aws",
  "icon": "aws",
  "color": "#ff9900",
  "description": "Validates advanced skills in designing, migrating, and continuously improving complex multi-account, multi-region solutions on AWS.",
  "passingScore": 750,
  "maxScore": 1000,
  "defaultTimeMinutes": 180,
  "blueprintSource": "https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-professional-03/solutions-architect-professional-03.html",
  "blueprintVerified": true,
  "domains": [
    {
      "id": "d1",
      "name": "Architecture Design and Implementation Built for the Cloud",
      "weight": 25
    },
    {
      "id": "d2",
      "name": "Security, Compliance, and Governance",
      "weight": 25
    },
    {
      "id": "d3",
      "name": "Cost-Optimized Architecture Design",
      "weight": 15
    },
    {
      "id": "d4",
      "name": "Resilience, Migration, and Business Continuity",
      "weight": 15
    },
    {
      "id": "d5",
      "name": "Operational Excellence and Automation",
      "weight": 20
    }
  ]
};
