export const AWS_SAP_QUESTIONS_21 = [
  {
    id: "aws-sap-501",
    difficulty: "medium",
    certId: "aws-sap",
    domainId: "d1",
    domainName: "Architecture Design and Implementation Built for the Cloud",
    title: "Grounding a Foundation Model in Company Documents",
    scenario: "A legal team wants an assistant that answers from 40,000 contracts held in Amazon S3. Contracts change weekly, every answer must cite its source document, and the team has no capacity to run an ingestion pipeline.",
    question: "Which design meets these requirements with the least operational effort?",
    options: [
      { id: 'A', text: "Fine-tune a foundation model on the source contracts each week, and deploy every new version behind Provisioned Throughput for the assistant." },
      { id: 'B', text: "Create an Amazon Bedrock knowledge base over the S3 data source, sync it on a schedule, and query it with RetrieveAndGenerate." },
      { id: 'C', text: "Run an embedding job on AWS Batch that writes to a self-managed vector database, then assemble each prompt in AWS Lambda." },
      { id: 'D', text: "Place the full contract library in the system prompt and rely on prompt caching to control the cost of each request." }
    ],
    correctAnswers: ['B'],
    type: "single",
    explanation: "A knowledge base manages chunking, embedding, storage and retrieval, re-indexes changed objects at each sync, and returns citations with the generated answer. Weekly fine-tuning is expensive, teaches style more reliably than facts, and cannot cite a document. The AWS Batch pipeline can work but is precisely the ingestion system the team cannot run. A library of this size far exceeds any model context window, so caching the prompt does not help.",
    referenceUrl: "https://docs.aws.amazon.com/bedrock/latest/userguide/knowledge-base.html",
    tags: ["Bedrock", "RAG", "Knowledge Bases"]
  },
  {
    id: "aws-sap-502",
    difficulty: "hard",
    certId: "aws-sap",
    domainId: "d2",
    domainName: "Security, Compliance, and Governance",
    title: "One Content Policy Across Several Model Hosts",
    scenario: "A bank runs some models on Amazon Bedrock and one open-weight model on an Amazon SageMaker AI endpoint. Compliance requires identical denied topics and PII masking for prompts and responses on both.",
    question: "What should the architect recommend?",
    options: [
      { id: 'A', text: "Attach a service control policy that denies the SageMaker InvokeEndpoint and Bedrock InvokeModel actions when a request contains restricted topics." },
      { id: 'B', text: "Repeat the policy wording in the system prompt of every application and review transcripts for violations each month." },
      { id: 'C', text: "Enable Amazon Macie on the buckets that store transcripts and quarantine any object that holds personal data." },
      { id: 'D', text: "Define one guardrail, reference it in Bedrock calls, and call ApplyGuardrail around the other endpoint." }
    ],
    correctAnswers: ['D'],
    type: "single",
    explanation: "ApplyGuardrail evaluates text without invoking a Bedrock model, so you can define one guardrail, reference it in Bedrock calls, and apply the same denied topics and PII filters around the other endpoint. A service control policy evaluates principals, actions and request context, never the content of a prompt. Instructions in a system prompt are guidance to the model and not an enforced control. Macie finds personal data in S3 after the response has already reached the user.",
    referenceUrl: "https://docs.aws.amazon.com/bedrock/latest/userguide/guardrails-use-independent-api.html",
    tags: ["Bedrock", "Guardrails", "SageMaker AI"]
  },
  {
    id: "aws-sap-503",
    difficulty: "hard",
    certId: "aws-sap",
    domainId: "d1",
    domainName: "Architecture Design and Implementation Built for the Cloud",
    title: "Hosting Long-Running Agents for Many Tenants",
    scenario: "A SaaS provider is deploying an agent built with an open-source framework. Sessions can run for several hours, tenants must not share compute within a session, and the agent needs to call existing internal REST APIs as tools.",
    question: "Which TWO choices meet these requirements with the least custom infrastructure? (Choose two.)",
    options: [
      { id: 'A', text: "Host the agent on Amazon Bedrock AgentCore Runtime, which isolates each user session in its own microVM." },
      { id: 'B', text: "Host the agent in one AWS Lambda function and raise the function timeout to cover the longest session." },
      { id: 'C', text: "Expose the REST APIs to the agent as tools through Amazon Bedrock AgentCore Gateway." },
      { id: 'D', text: "Run one shared Amazon ECS task that serves all tenants, and separate their sessions and tools by a tenant ID that is held in memory." },
      { id: 'E', text: "Copy the responses of each REST API into an Amazon Bedrock knowledge base every night." }
    ],
    correctAnswers: ['A', 'C'],
    type: "multiple",
    explanation: "AgentCore Runtime is framework-agnostic, supports sessions lasting up to eight hours and gives each session a dedicated microVM. AgentCore Gateway turns existing APIs and Lambda functions into tools an agent can call. A standard Lambda invocation stops at 15 minutes, which is shorter than these sessions. A shared ECS task keeps tenants in the same process and fails the isolation requirement. A nightly copy supplies stale data and cannot carry out an action through the API.",
    referenceUrl: "https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/agents-tools-runtime.html",
    tags: ["Bedrock AgentCore", "Agents", "Multi-Tenancy"]
  },
  {
    id: "aws-sap-504",
    difficulty: "medium",
    certId: "aws-sap",
    domainId: "d2",
    domainName: "Security, Compliance, and Governance",
    title: "Protecting Recorded Traffic From Future Decryption",
    scenario: "A health agency must keep data confidential for 25 years. Its risk team is concerned that TLS sessions captured today could be decrypted later by a quantum computer. Clients connect through an Application Load Balancer.",
    question: "Which change addresses this risk?",
    options: [
      { id: 'A', text: "Replace the RSA 2048 certificate on the listener with an RSA 4096 certificate issued by AWS Certificate Manager." },
      { id: 'B', text: "Rotate the AWS KMS keys that encrypt the stored records every 90 days." },
      { id: 'C', text: "Select a post-quantum TLS security policy on the listener so that capable clients negotiate a hybrid ML-KEM key exchange." },
      { id: 'D', text: "Require mutual TLS on the listener so that only clients holding a trusted certificate are able to connect." }
    ],
    correctAnswers: ['C'],
    type: "single",
    explanation: "The threat is to key exchange: an attacker who stores a session needs the shared secret later. A hybrid exchange combines a classical algorithm with ML-KEM, so the session stays protected if either one holds. The certificate only authenticates the server, and a longer RSA key does not change how session keys are agreed. KMS rotation concerns data at rest. Mutual TLS controls who may connect but leaves the key exchange unchanged.",
    referenceUrl: "https://docs.aws.amazon.com/elasticloadbalancing/latest/application/describe-ssl-policies.html",
    tags: ["Post-Quantum", "TLS", "ALB"]
  },
  {
    id: "aws-sap-505",
    difficulty: "medium",
    certId: "aws-sap",
    domainId: "d1",
    domainName: "Architecture Design and Implementation Built for the Cloud",
    title: "Managed Apache Iceberg Storage",
    scenario: "A data platform stores streaming events as Apache Iceberg tables in a general purpose S3 bucket. Queries slow down as small files build up, and engineers spend hours each week on compaction and on expiring snapshots.",
    question: "Which change removes this maintenance work while keeping the Iceberg format?",
    options: [
      { id: 'A', text: "Move the tables to Amazon S3 Tables, which performs compaction, snapshot management and unreferenced file removal." },
      { id: 'B', text: "Enable S3 Intelligent-Tiering on the bucket that holds the tables, so that small files move to a faster access tier without compaction." },
      { id: 'C', text: "Add an S3 Lifecycle rule that deletes data files older than seven days." },
      { id: 'D', text: "Turn on S3 Transfer Acceleration for the bucket and increase the number of query workers." }
    ],
    correctAnswers: ['A'],
    type: "single",
    explanation: "Table buckets in S3 Tables store Iceberg tables natively and run compaction, snapshot expiry and unreferenced file cleanup automatically. Intelligent-Tiering changes storage cost and never merges files. A Lifecycle rule works on objects with no knowledge of table metadata, so it would delete files that current snapshots still reference and corrupt the table. Transfer Acceleration speeds up long-distance transfers to a bucket and has no effect on file layout.",
    referenceUrl: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/s3-tables-maintenance.html",
    tags: ["S3 Tables", "Iceberg", "Lakehouse"]
  },
  {
    id: "aws-sap-506",
    difficulty: "hard",
    certId: "aws-sap",
    domainId: "d1",
    domainName: "Architecture Design and Implementation Built for the Cloud",
    title: "Service-to-Service Access With Overlapping Networks",
    scenario: "After an acquisition, 30 AWS accounts need to call each other’s HTTP services. Many of the VPCs use the same CIDR ranges and cannot be renumbered. Each call must be authenticated with IAM.",
    question: "Which solution meets these requirements?",
    options: [
      { id: 'A', text: "Attach every VPC to a transit gateway and propagate all routes into one shared route table." },
      { id: 'B', text: "Create Amazon VPC Lattice services with IAM auth policies, and share a service network with the accounts through AWS RAM." },
      { id: 'C', text: "Create a full mesh of VPC peering connections and restrict callers with security group references." },
      { id: 'D', text: "Share one AWS Cloud Map private namespace with all accounts so that each service can resolve the others by name." }
    ],
    correctAnswers: ['B'],
    type: "single",
    explanation: "VPC Lattice connects clients to services at the application layer, handles the address translation between networks, and so works when CIDR ranges overlap. Auth policies evaluate the IAM identity on each signed request, and AWS RAM shares the service network across accounts. A transit gateway cannot route between attachments whose ranges are identical. VPC peering is refused when CIDR blocks overlap. Cloud Map supplies discovery only, with no network path and no authentication of the caller.",
    referenceUrl: "https://docs.aws.amazon.com/vpc-lattice/latest/ug/what-is-vpc-lattice.html",
    tags: ["VPC Lattice", "Multi-Account", "Networking"]
  },
  {
    id: "aws-sap-507",
    difficulty: "medium",
    certId: "aws-sap",
    domainId: "d2",
    domainName: "Security, Compliance, and Governance",
    title: "Reusing Workload Roles Across Many EKS Clusters",
    scenario: "A platform team runs 60 Amazon EKS clusters on Linux EC2 nodes. Each new cluster requires its own IAM OIDC provider and an edit to the trust policy of every workload role, and some trust policies have reached the size limit.",
    question: "Which change fixes the scaling problem and keeps permissions separate for each workload?",
    options: [
      { id: 'A', text: "Attach all workload permissions to the node instance role and limit access with Kubernetes network policies." },
      { id: 'B', text: "Store an IAM user access key for each workload in AWS Secrets Manager and mount it with the CSI driver." },
      { id: 'C', text: "Raise the trust policy quota and keep one statement per cluster in each role." },
      { id: 'D', text: "Use EKS Pod Identity associations, with roles that trust the pods.eks.amazonaws.com service principal." }
    ],
    correctAnswers: ['D'],
    type: "single",
    explanation: "With EKS Pod Identity the role trusts one service principal, so the same role works in any cluster without an OIDC provider or a trust policy edit; an association maps it to a service account. Permissions on the node role are available to every pod on the node. Access keys in Secrets Manager are long-lived credentials that must be rotated. A higher quota delays the limit and leaves the same manual edit for every new cluster.",
    referenceUrl: "https://docs.aws.amazon.com/eks/latest/userguide/pod-identities.html",
    tags: ["EKS", "Pod Identity", "IAM"]
  },
  {
    id: "aws-sap-508",
    difficulty: "medium",
    certId: "aws-sap",
    domainId: "d5",
    domainName: "Operational Excellence and Automation",
    title: "Stopping Vulnerable Images Before They Reach the Registry",
    scenario: "Security policy states that a container image with a critical vulnerability must never be stored in Amazon ECR. Enhanced scanning is enabled on the registry, but findings arrive only after the push.",
    question: "Which TWO steps enforce the policy in the build pipeline? (Choose two.)",
    options: [
      { id: 'A', text: "Turn on tag immutability so that an image with a critical finding cannot be overwritten by a later push from the pipeline." },
      { id: 'B', text: "Scan the built image with the Amazon Inspector CI/CD integration." },
      { id: 'C', text: "Add an ECR lifecycle policy that expires untagged images after one day." },
      { id: 'D', text: "Fail the build, before the push stage, when the scan reports a critical finding." },
      { id: 'E', text: "Send ECR scan findings to AWS Security Hub and review them every week." }
    ],
    correctAnswers: ['B', 'D'],
    type: "multiple",
    explanation: "Amazon Inspector can assess an image during the build from its software bill of materials, and a threshold that fails the job stops the pipeline before anything is pushed. Immutable tags protect an existing tag and say nothing about what the image contains. A lifecycle policy removes images after they have been stored and selects them by tag, count or age. Security Hub gathers findings for an image that is already in the registry.",
    referenceUrl: "https://docs.aws.amazon.com/inspector/latest/user/scanning-cicd.html",
    tags: ["Inspector", "ECR", "CI/CD"]
  },
  {
    id: "aws-sap-509",
    difficulty: "medium",
    certId: "aws-sap",
    domainId: "d5",
    domainName: "Operational Excellence and Automation",
    title: "Keeping Prompts and Responses for Audit",
    scenario: "An insurer must keep the full text of every prompt and response sent through Amazon Bedrock for seven years. AWS CloudTrail is already enabled, but auditors report that the text itself is missing.",
    question: "What should the architect do?",
    options: [
      { id: 'A', text: "Enable Amazon Bedrock model invocation logging in each Region in use and deliver the logs to an S3 bucket with a retention policy." },
      { id: 'B', text: "Enable CloudTrail Insights on the existing trail in every Region in use, so that it records the request and response body of each Bedrock call." },
      { id: 'C', text: "Create an Amazon CloudWatch dashboard of the InputTokenCount and OutputTokenCount metrics and export it monthly." },
      { id: 'D', text: "Enable VPC Flow Logs on the Bedrock interface endpoint and deliver them to Amazon S3." }
    ],
    correctAnswers: ['A'],
    type: "single",
    explanation: "Model invocation logging captures request and response data together with metadata and is disabled by default, so it must be switched on in each Region that serves requests. CloudTrail records who called which API, and Insights only detects unusual call or error rates. Token metrics show volume without content. Flow logs describe the addresses, ports and byte counts of connections, and the payload is encrypted in transit in any case.",
    referenceUrl: "https://docs.aws.amazon.com/bedrock/latest/userguide/model-invocation-logging.html",
    tags: ["Bedrock", "Observability", "Audit"]
  },
  {
    id: "aws-sap-510",
    difficulty: "easy",
    certId: "aws-sap",
    domainId: "d3",
    domainName: "Cost-Optimized Architecture Design",
    title: "Lowering the Cost of Overnight Inference",
    scenario: "A retailer summarizes three million product reviews each night with a foundation model on Amazon Bedrock. Results are needed by the next morning, and requests currently run one at a time at on-demand prices.",
    question: "Which TWO changes reduce the inference cost while still meeting the deadline? (Choose two.)",
    options: [
      { id: 'A', text: "Purchase Provisioned Throughput for Bedrock inference on the current model and keep it running all day." },
      { id: 'B', text: "Submit the reviews from Amazon S3 as Amazon Bedrock batch inference jobs." },
      { id: 'C', text: "Request a higher on-demand quota so that the requests finish sooner." },
      { id: 'D', text: "Move the workload to a Region that is closer to the customers." },
      { id: 'E', text: "Test a smaller model on a sample and adopt it if quality holds." }
    ],
    correctAnswers: ['B', 'E'],
    type: "multiple",
    explanation: "Batch inference processes prompts asynchronously from S3 at a lower price than on-demand for supported models, which suits work that can wait until morning. A smaller model costs less per token, and testing a sample shows whether quality holds. Provisioned Throughput bills by the hour and would sit idle all day. A higher quota changes speed and leaves the price per token the same. Proximity to customers has no bearing on an overnight job.",
    referenceUrl: "https://docs.aws.amazon.com/bedrock/latest/userguide/batch-inference.html",
    tags: ["Bedrock", "Batch Inference", "Cost Optimization"]
  }
];

export default AWS_SAP_QUESTIONS_21;
