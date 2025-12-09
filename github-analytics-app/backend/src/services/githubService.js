import fetch from 'node-fetch';

const GITHUB_GRAPHQL_API = 'https://api.github.com/graphql';

// Get token dynamically each time instead of at import
function getToken() {
  return process.env.GITHUB_TOKEN;
}

async function queryGitHub(query, variables = {}) {
  const token = getToken();
  
  console.log('🔍 Making GitHub API request...');
  console.log('Token present:', token ? 'Yes (length: ' + token.length + ')' : 'No');
  
  if (!token) {
    throw new Error('GITHUB_TOKEN environment variable is not set!');
  }
  
  const response = await fetch(GITHUB_GRAPHQL_API, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'GitHub-Analytics-App'
    },
    body: JSON.stringify({ query, variables })
  });

  const result = await response.json();
  
  console.log('GitHub Response Status:', response.status);
  console.log('GitHub Full Response:', JSON.stringify(result, null, 2));
  
  if (result.errors) {
    console.error('❌ GitHub GraphQL Errors:', JSON.stringify(result.errors, null, 2));
    throw new Error(`GitHub API Error: ${result.errors[0].message}`);
  }
  
  if (!result.data) {
    console.error('❌ No data in response. Full response:', result);
    throw new Error('GitHub API returned no data. Response: ' + JSON.stringify(result));
  }
  
  return result.data;
}

export async function fetchRepoDetails(owner, name) {
  console.log(`\n🔍 Fetching repo: ${owner}/${name}`);
  
  const query = `
    query($owner: String!, $name: String!) {
      repository(owner: $owner, name: $name) {
        name
        owner {
          login
        }
        description
        url
        stargazerCount
        forkCount
        watchers {
          totalCount
        }
        issues(states: OPEN) {
          totalCount
        }
        primaryLanguage {
          name
        }
        languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
        createdAt
        updatedAt
      }
    }
  `;

  try {
    const data = await queryGitHub(query, { owner, name });
    
    console.log('✅ Data received from GitHub');
    
    if (!data.repository) {
      console.error('❌ Repository field is null/undefined');
      throw new Error(`Repository ${owner}/${name} not found`);
    }

    const repo = data.repository;
    
    let languages = [];
    if (repo.languages && repo.languages.edges && repo.languages.edges.length > 0) {
      const totalSize = repo.languages.edges.reduce((sum, edge) => sum + edge.size, 0);
      languages = repo.languages.edges.map(edge => ({
        name: edge.node.name,
        percentage: parseFloat(((edge.size / totalSize) * 100).toFixed(2)),
        color: edge.node.color || '#cccccc'
      }));
    }

    const result = {
      owner: repo.owner.login,
      name: repo.name,
      fullName: `${repo.owner.login}/${repo.name}`,
      description: repo.description || 'No description',
      url: repo.url,
      stars: repo.stargazerCount || 0,
      forks: repo.forkCount || 0,
      watchers: repo.watchers?.totalCount || 0,
      openIssues: repo.issues?.totalCount || 0,
      language: repo.primaryLanguage?.name || 'Unknown',
      languages,
      createdAt: repo.createdAt,
      updatedAt: repo.updatedAt
    };

    console.log('✅ Processed repo data:', result.fullName);
    return result;
    
  } catch (error) {
    console.error('❌ fetchRepoDetails error:', error.message);
    throw error;
  }
}

export async function fetchContributors(owner, name, limit = 20) {
  const token = getToken();
  console.log(`\n🔍 Fetching contributors for: ${owner}/${name}`);
  
  try {
    const response = await fetch(
      `https://api.github.com/repos/${owner}/${name}/contributors?per_page=${limit}`,
      {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Accept': 'application/vnd.github+json',
          'User-Agent': 'GitHub-Analytics-App'
        }
      }
    );

    if (!response.ok) {
      console.error(`❌ Contributors API error: ${response.status}`);
      return [];
    }

    const contributors = await response.json();
    console.log(`✅ Fetched ${contributors.length} contributors`);
    
    return contributors.map(c => ({
      username: c.login,
      avatarUrl: c.avatar_url,
      contributions: c.contributions,
      profileUrl: c.html_url
    }));
  } catch (error) {
    console.error('❌ fetchContributors error:', error.message);
    return [];
  }
}

export async function fetchIssuesAndPRs(owner, name) {
  const query = `
    query($owner: String!, $name: String!) {
      repository(owner: $owner, name: $name) {
        openIssues: issues(states: OPEN) {
          totalCount
        }
        closedIssues: issues(states: CLOSED) {
          totalCount
        }
        openPRs: pullRequests(states: OPEN) {
          totalCount
        }
        closedPRs: pullRequests(states: CLOSED) {
          totalCount
        }
      }
    }
  `;

  try {
    const data = await queryGitHub(query, { owner, name });
    
    if (!data.repository) {
      return {
        openIssues: 0,
        closedIssues: 0,
        openPullRequests: 0,
        closedPullRequests: 0
      };
    }
    
    const repo = data.repository;
    return {
      openIssues: repo.openIssues.totalCount,
      closedIssues: repo.closedIssues.totalCount,
      openPullRequests: repo.openPRs.totalCount,
      closedPullRequests: repo.closedPRs.totalCount
    };
  } catch (error) {
    console.error('❌ fetchIssuesAndPRs error:', error.message);
    return {
      openIssues: 0,
      closedIssues: 0,
      openPullRequests: 0,
      closedPullRequests: 0
    };
  }
}

export async function fetchStargazersHistory(owner, name, limit = 100) {
  const query = `
    query($owner: String!, $name: String!, $limit: Int!, $cursor: String) {
      repository(owner: $owner, name: $name) {
        stargazers(first: $limit, after: $cursor, orderBy: {field: STARRED_AT, direction: ASC}) {
          edges {
            starredAt
            node {
              login
            }
          }
          pageInfo {
            hasNextPage
            endCursor
          }
        }
      }
    }
  `;

  try {
    const starHistory = [];
    let cursor = null;
    let hasNextPage = true;

    while (hasNextPage && starHistory.length < 500) {
      const data = await queryGitHub(query, { owner, name, limit, cursor });
      
      if (!data.repository) break;
      
      const stargazers = data.repository.stargazers;
      
      starHistory.push(...stargazers.edges.map(edge => ({
        starredAt: edge.starredAt
      })));

      hasNextPage = stargazers.pageInfo.hasNextPage;
      cursor = stargazers.pageInfo.endCursor;
    }

    return starHistory;
  } catch (error) {
    console.error('❌ fetchStargazersHistory error:', error.message);
    return [];
  }
}

// Add these functions to your existing githubService.js

export async function fetchRepoHealthMetrics(owner, name) {
  console.log(`\n🏥 Fetching health metrics for: ${owner}/${name}`);
  
  const query = `
    query($owner: String!, $name: String!) {
      repository(owner: $owner, name: $name) {
        defaultBranchRef {
          target {
            ... on Commit {
              history(first: 100) {
                totalCount
                edges {
                  node {
                    committedDate
                    additions
                    deletions
                  }
                }
              }
            }
          }
        }
        pullRequests(first: 50, states: [OPEN, CLOSED, MERGED], orderBy: {field: CREATED_AT, direction: DESC}) {
          edges {
            node {
              createdAt
              mergedAt
              closedAt
              state
              reviews(first: 10) {
                totalCount
              }
            }
          }
        }
        issues(first: 50, states: [OPEN, CLOSED], orderBy: {field: CREATED_AT, direction: DESC}) {
          edges {
            node {
              createdAt
              closedAt
              state
              comments {
                totalCount
              }
            }
          }
        }
        hasIssuesEnabled
        hasWikiEnabled
        isArchived
        licenseInfo {
          name
        }
        codeOfConduct {
          name
        }
        readme: object(expression: "HEAD:README.md") {
          ... on Blob {
            text
          }
        }
        vulnerabilityAlerts(first: 10) {
          totalCount
        }
      }
    }
  `;

  try {
    const data = await queryGitHub(query, { owner, name });
    
    if (!data.repository) {
      throw new Error(`Repository ${owner}/${name} not found`);
    }

    const repo = data.repository;
    
    // Calculate metrics
    const commits = repo.defaultBranchRef?.target?.history?.edges || [];
    const prs = repo.pullRequests?.edges || [];
    const issues = repo.issues?.edges || [];
    
    // PR metrics
    const mergedPRs = prs.filter(pr => pr.node.state === 'MERGED');
    const avgPRMergeTime = calculateAvgTimeToMerge(mergedPRs);
    const prReviewRate = calculateReviewRate(prs);
    
    // Issue metrics
    const closedIssues = issues.filter(issue => issue.node.state === 'CLOSED');
    const avgIssueResponseTime = calculateAvgResponseTime(issues);
    const avgIssueCloseTime = calculateAvgCloseTime(closedIssues);
    
    // Commit metrics
    const commitFrequency = calculateCommitFrequency(commits);
    const codeChurnRate = calculateCodeChurn(commits);
    
    // Documentation score
    const documentationScore = calculateDocumentationScore({
      hasReadme: !!repo.readme,
      hasWiki: repo.hasWikiEnabled,
      hasLicense: !!repo.licenseInfo,
      hasCodeOfConduct: !!repo.codeOfConduct,
      readmeLength: repo.readme?.text?.length || 0
    });
    
    // Security score
    const securityScore = calculateSecurityScore({
      vulnerabilityCount: repo.vulnerabilityAlerts?.totalCount || 0,
      hasLicense: !!repo.licenseInfo,
      isArchived: repo.isArchived
    });
    
    return {
      healthScore: calculateOverallHealthScore({
        prMergeTime: avgPRMergeTime,
        prReviewRate,
        issueResponseTime: avgIssueResponseTime,
        issueCloseTime: avgIssueCloseTime,
        commitFrequency,
        documentationScore,
        securityScore
      }),
      codeVelocity: {
        avgPRMergeTime,
        avgIssueCloseTime,
        avgIssueResponseTime,
        commitFrequency,
        codeChurnRate,
        prThroughput: mergedPRs.length,
        issueResolutionRate: (closedIssues.length / issues.length * 100) || 0
      },
      qualityMetrics: {
        prReviewRate,
        documentationScore,
        securityScore,
        maintenanceScore: calculateMaintenanceScore(commits, repo.isArchived)
      }
    };
    
  } catch (error) {
    console.error('❌ fetchRepoHealthMetrics error:', error.message);
    throw error;
  }
}

// Helper functions for calculations
function calculateAvgTimeToMerge(mergedPRs) {
  if (mergedPRs.length === 0) return 0;
  
  const times = mergedPRs.map(pr => {
    const created = new Date(pr.node.createdAt);
    const merged = new Date(pr.node.mergedAt);
    return (merged - created) / (1000 * 60 * 60); // hours
  });
  
  return Math.round(times.reduce((a, b) => a + b, 0) / times.length);
}

function calculateReviewRate(prs) {
  if (prs.length === 0) return 0;
  
  const reviewedPRs = prs.filter(pr => pr.node.reviews.totalCount > 0).length;
  return Math.round((reviewedPRs / prs.length) * 100);
}

function calculateAvgResponseTime(issues) {
  if (issues.length === 0) return 0;
  
  const times = issues
    .filter(issue => issue.node.comments.totalCount > 0)
    .map(issue => {
      const created = new Date(issue.node.createdAt);
      const now = new Date();
      return (now - created) / (1000 * 60 * 60); // hours
    });
  
  if (times.length === 0) return 0;
  return Math.round(times.reduce((a, b) => a + b, 0) / times.length);
}

function calculateAvgCloseTime(closedIssues) {
  if (closedIssues.length === 0) return 0;
  
  const times = closedIssues.map(issue => {
    const created = new Date(issue.node.createdAt);
    const closed = new Date(issue.node.closedAt);
    return (closed - created) / (1000 * 60 * 60 * 24); // days
  });
  
  return Math.round(times.reduce((a, b) => a + b, 0) / times.length);
}

function calculateCommitFrequency(commits) {
  if (commits.length < 2) return 0;
  
  const dates = commits.map(c => new Date(c.node.committedDate));
  const oldestDate = new Date(Math.min(...dates));
  const newestDate = new Date(Math.max(...dates));
  const daysDiff = (newestDate - oldestDate) / (1000 * 60 * 60 * 24);
  
  return daysDiff > 0 ? Math.round((commits.length / daysDiff) * 7) : 0; // commits per week
}

function calculateCodeChurn(commits) {
  if (commits.length === 0) return 0;
  
  const totalAdditions = commits.reduce((sum, c) => sum + (c.node.additions || 0), 0);
  const totalDeletions = commits.reduce((sum, c) => sum + (c.node.deletions || 0), 0);
  
  if (totalAdditions === 0) return 0;
  return Math.round((totalDeletions / totalAdditions) * 100);
}

function calculateDocumentationScore(docs) {
  let score = 0;
  
  if (docs.hasReadme) score += 30;
  if (docs.readmeLength > 500) score += 20;
  if (docs.readmeLength > 2000) score += 10;
  if (docs.hasWiki) score += 15;
  if (docs.hasLicense) score += 15;
  if (docs.hasCodeOfConduct) score += 10;
  
  return Math.min(score, 100);
}

function calculateSecurityScore(security) {
  let score = 100;
  
  score -= security.vulnerabilityCount * 10;
  if (!security.hasLicense) score -= 20;
  if (security.isArchived) score -= 30;
  
  return Math.max(score, 0);
}

function calculateMaintenanceScore(commits, isArchived) {
  if (isArchived) return 0;
  if (commits.length === 0) return 50;
  
  const latestCommit = commits[0];
  const daysSinceLastCommit = (new Date() - new Date(latestCommit.node.committedDate)) / (1000 * 60 * 60 * 24);
  
  if (daysSinceLastCommit < 7) return 100;
  if (daysSinceLastCommit < 30) return 80;
  if (daysSinceLastCommit < 90) return 60;
  if (daysSinceLastCommit < 180) return 40;
  return 20;
}

function calculateOverallHealthScore(metrics) {
  // Weighted scoring algorithm
  let score = 0;
  
  // PR merge time (15 points) - faster is better
  if (metrics.prMergeTime < 24) score += 15;
  else if (metrics.prMergeTime < 72) score += 10;
  else if (metrics.prMergeTime < 168) score += 5;
  
  // PR review rate (20 points)
  score += (metrics.prReviewRate / 100) * 20;
  
  // Issue response time (15 points) - faster is better
  if (metrics.issueResponseTime < 24) score += 15;
  else if (metrics.issueResponseTime < 72) score += 10;
  else if (metrics.issueResponseTime < 168) score += 5;
  
  // Issue close time (10 points) - faster is better
  if (metrics.issueCloseTime < 7) score += 10;
  else if (metrics.issueCloseTime < 14) score += 7;
  else if (metrics.issueCloseTime < 30) score += 4;
  
  // Commit frequency (10 points)
  if (metrics.commitFrequency > 10) score += 10;
  else if (metrics.commitFrequency > 5) score += 7;
  else if (metrics.commitFrequency > 2) score += 4;
  
  // Documentation (15 points)
  score += (metrics.documentationScore / 100) * 15;
  
  // Security (15 points)
  score += (metrics.securityScore / 100) * 15;
  
  return Math.round(Math.min(score, 100));
}
