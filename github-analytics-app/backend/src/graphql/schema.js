export const typeDefs = `#graphql
  type Language {
    name: String!
    percentage: Float!
    color: String!
  }

  type Repo {
    id: ID              # ← Remove the ! (make it nullable)
    owner: String!
    name: String!
    fullName: String!
    description: String
    url: String!
    stars: Int!
    forks: Int!
    watchers: Int!
    openIssues: Int!
    language: String
    languages: [Language!]!
    createdAt: String!
    updatedAt: String!
    lastFetched: String
  }

  type Snapshot {
    id: ID!
    repoId: ID!
    fullName: String!
    stars: Int!
    forks: Int!
    openIssues: Int!
    closedIssues: Int!
    openPullRequests: Int!
    closedPullRequests: Int!
    contributors: Int!
    timestamp: String!
  }

  type Contributor {
    id: ID!
    username: String!
    avatarUrl: String!
    contributions: Int!
    profileUrl: String!
  }

  type HealthScore {
    score: Int!
    breakdown: HealthBreakdown!
    codeVelocity: CodeVelocity!
    qualityMetrics: QualityMetrics!
    grade: String!
    insights: [String!]!
  }

  type HealthBreakdown {
    prManagement: Int!
    issueManagement: Int!
    codeActivity: Int!
    documentation: Int!
    security: Int!
    maintenance: Int!
  }

  type CodeVelocity {
    avgPRMergeTime: Float!
    avgIssueCloseTime: Float!
    avgIssueResponseTime: Float!
    commitFrequency: Float!
    codeChurnRate: Float!
    prThroughput: Int!
    issueResolutionRate: Float!
  }

  type QualityMetrics {
    prReviewRate: Float!
    documentationScore: Int!
    securityScore: Int!
    maintenanceScore: Int!
  }

  type Query {
    searchRepo(owner: String!, name: String!): Repo
    getRepo(id: ID!): Repo
    getRepoSnapshots(fullName: String!, days: Int): [Snapshot!]!
    getContributors(fullName: String!, limit: Int): [Contributor!]!
    compareRepos(repos: [String!]!): [Repo!]!
    getRepoHealth(owner: String!, name: String!): HealthScore!
  }

  type Mutation {
    refreshRepo(owner: String!, name: String!): Repo
  }
`;
