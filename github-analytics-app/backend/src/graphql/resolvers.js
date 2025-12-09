import Repo from '../models/Repo.js';
import RepoSnapshot from '../models/RepoSnapshot.js';
import Contributor from '../models/Contributor.js';
import {
  fetchRepoDetails,
  fetchContributors,
  fetchIssuesAndPRs,
  fetchRepoHealthMetrics
} from '../services/githubService.js';

export const resolvers = {
  Query: {
    searchRepo: async (_, { owner, name }) => {
      try {
        console.log(`Searching for repo: ${owner}/${name}`);
        const repoData = await fetchRepoDetails(owner, name);
        
        // Save to database first to get the _id
        const repo = await Repo.findOneAndUpdate(
          { fullName: repoData.fullName },
          { ...repoData, lastFetched: new Date() },
          { upsert: true, new: true }
        );

        // Now create snapshot with the repoId
        await RepoSnapshot.create({
          repoId: repo._id,
          fullName: repoData.fullName,
          stars: repoData.stars,
          forks: repoData.forks,
          openIssues: repoData.openIssues,
          closedIssues: 0,
          openPullRequests: 0,
          closedPullRequests: 0,
          contributors: 0,
          timestamp: new Date()
        });

        return repoData;
      } catch (error) {
        console.error('❌ searchRepo error:', error);
        throw new Error(`Failed to fetch repo: ${error.message}`);
      }
    },

    getRepo: async (_, { id }) => {
      return await Repo.findById(id);
    },

    getRepoSnapshots: async (_, { fullName, days = 30 }) => {
      const since = new Date();
      since.setDate(since.getDate() - days);
      
      const snapshots = await RepoSnapshot.find({
        fullName,
        timestamp: { $gte: since }
      }).sort({ timestamp: 1 });

      return snapshots;
    },

    getContributors: async (_, { fullName, limit = 20 }) => {
      try {
        console.log(`👥 Fetching contributors for: ${fullName}`);
        const [owner, name] = fullName.split('/');
        
        // Find repo first
        const repo = await Repo.findOne({ fullName });
        if (!repo) {
          throw new Error('Repository not found. Search for it first.');
        }
        
        // Fetch contributors from GitHub
        const contributors = await fetchContributors(owner, name, limit);
        console.log(`✅ Fetched ${contributors.length} contributors from GitHub`);
        
        // Save to database with correct fields
        await Promise.all(
          contributors.map(c =>
            Contributor.findOneAndUpdate(
              { fullName, username: c.username }, // Match on fullName + username
              { 
                repoId: repo._id,
                fullName,
                username: c.username,
                avatarUrl: c.avatarUrl,
                contributions: c.contributions,
                profileUrl: c.profileUrl,
                lastUpdated: new Date()
              },
              { upsert: true, new: true }
            )
          )
        );

        // Return the data for GraphQL
        return contributors.map(c => ({
          id: c.username,
          username: c.username,
          avatarUrl: c.avatarUrl,
          contributions: c.contributions,
          profileUrl: c.profileUrl
        }));
      } catch (error) {
        console.error('❌ getContributors error:', error.message);
        throw new Error(`Failed to fetch contributors: ${error.message}`);
      }
    },

    compareRepos: async (_, { repos }) => {
      try {
        const results = await Promise.all(
          repos.map(async (fullName) => {
            const [owner, name] = fullName.split('/');
            return await fetchRepoDetails(owner, name);
          })
        );
        return results;
      } catch (error) {
        throw new Error(`Failed to compare repos: ${error.message}`);
      }
    },

    getRepoHealth: async (_, { owner, name }) => {
      try {
        console.log(`🏥 Calculating health score for: ${owner}/${name}`);
        
        const healthData = await fetchRepoHealthMetrics(owner, name);
        
        // Determine grade based on score
        const score = healthData.healthScore;
        let grade;
        if (score >= 90) grade = 'A+';
        else if (score >= 85) grade = 'A';
        else if (score >= 80) grade = 'A-';
        else if (score >= 75) grade = 'B+';
        else if (score >= 70) grade = 'B';
        else if (score >= 65) grade = 'B-';
        else if (score >= 60) grade = 'C+';
        else if (score >= 55) grade = 'C';
        else if (score >= 50) grade = 'C-';
        else if (score >= 45) grade = 'D+';
        else if (score >= 40) grade = 'D';
        else grade = 'F';
        
        // Generate insights
        const insights = generateHealthInsights(healthData);
        
        // Calculate breakdown scores
        const breakdown = {
          prManagement: calculatePRScore(healthData.codeVelocity, healthData.qualityMetrics),
          issueManagement: calculateIssueScore(healthData.codeVelocity),
          codeActivity: calculateActivityScore(healthData.codeVelocity),
          documentation: healthData.qualityMetrics.documentationScore,
          security: healthData.qualityMetrics.securityScore,
          maintenance: healthData.qualityMetrics.maintenanceScore
        };
        
        return {
          score,
          grade,
          breakdown,
          codeVelocity: healthData.codeVelocity,
          qualityMetrics: healthData.qualityMetrics,
          insights
        };
        
      } catch (error) {
        console.error('❌ Health score calculation error:', error);
        throw new Error(`Failed to calculate health score: ${error.message}`);
      }
    }
  },

  Mutation: {
    refreshRepo: async (_, { owner, name }) => {
      try {
        const repoData = await fetchRepoDetails(owner, name);
        
        const repo = await Repo.findOneAndUpdate(
          { fullName: repoData.fullName },
          { ...repoData, lastFetched: new Date() },
          { upsert: true, new: true }
        );

        // Fetch and update contributors
        const contributors = await fetchContributors(owner, name);
        await Promise.all(
          contributors.map(c =>
            Contributor.findOneAndUpdate(
              { fullName: repoData.fullName, username: c.username },
              { 
                repoId: repo._id,
                fullName: repoData.fullName,
                username: c.username,
                avatarUrl: c.avatarUrl,
                contributions: c.contributions,
                profileUrl: c.profileUrl,
                lastUpdated: new Date()
              },
              { upsert: true, new: true }
            )
          )
        );
        
        return repoData;
      } catch (error) {
        throw new Error(`Failed to refresh repo: ${error.message}`);
      }
    }
  }
};

// ========================================
// Helper Functions for Health Score
// ========================================

function calculatePRScore(velocity, quality) {
  let score = 100;
  
  if (velocity.avgPRMergeTime > 168) score -= 40;
  else if (velocity.avgPRMergeTime > 72) score -= 20;
  
  if (quality.prReviewRate < 30) score -= 40;
  else if (quality.prReviewRate < 60) score -= 20;
  
  if (velocity.prThroughput > 20) score += 10;
  else if (velocity.prThroughput > 10) score += 5;
  
  return Math.max(Math.min(score, 100), 0);
}

function calculateIssueScore(velocity) {
  let score = 100;
  
  if (velocity.avgIssueResponseTime > 168) score -= 30;
  else if (velocity.avgIssueResponseTime > 72) score -= 15;
  
  if (velocity.avgIssueCloseTime > 30) score -= 20;
  else if (velocity.avgIssueCloseTime > 14) score -= 10;
  
  if (velocity.issueResolutionRate < 40) score -= 30;
  else if (velocity.issueResolutionRate < 60) score -= 15;
  else if (velocity.issueResolutionRate > 80) score += 10;
  
  return Math.max(Math.min(score, 100), 0);
}

function calculateActivityScore(velocity) {
  let score = 100;
  
  if (velocity.commitFrequency < 1) score -= 50;
  else if (velocity.commitFrequency < 3) score -= 30;
  else if (velocity.commitFrequency < 5) score -= 15;
  else if (velocity.commitFrequency > 20) score += 10;
  
  if (velocity.codeChurnRate > 80) score -= 30;
  else if (velocity.codeChurnRate > 60) score -= 15;
  else if (velocity.codeChurnRate < 30) score += 5;
  
  return Math.max(Math.min(score, 100), 0);
}

function generateHealthInsights(healthData) {
  const insights = [];
  const { codeVelocity, qualityMetrics } = healthData;
  
  if (codeVelocity.avgPRMergeTime < 24) {
    insights.push('⚡ Lightning-fast PR merges - excellent team responsiveness!');
  } else if (codeVelocity.avgPRMergeTime < 72) {
    insights.push('✅ Good PR merge time - team is responsive');
  } else if (codeVelocity.avgPRMergeTime > 168) {
    insights.push('⚠️ PRs taking over a week to merge - consider faster review cycles');
  }
  
  if (qualityMetrics.prReviewRate > 90) {
    insights.push('🌟 Outstanding code review culture - almost all PRs reviewed!');
  } else if (qualityMetrics.prReviewRate > 70) {
    insights.push('✅ Strong code review practices - most PRs get reviewed');
  } else if (qualityMetrics.prReviewRate < 50) {
    insights.push('⚠️ Low PR review rate - code quality may be at risk');
  }
  
  if (codeVelocity.commitFrequency > 15) {
    insights.push('🚀 Extremely active repository - commits happening daily!');
  } else if (codeVelocity.commitFrequency > 7) {
    insights.push('✅ Healthy commit frequency - regular development activity');
  } else if (codeVelocity.commitFrequency < 2) {
    insights.push('📉 Low commit frequency - repository may be losing momentum');
  }
  
  if (codeVelocity.issueResolutionRate > 75) {
    insights.push('✨ Excellent issue management - most issues get resolved!');
  } else if (codeVelocity.issueResolutionRate < 40) {
    insights.push('⚠️ Many unresolved issues - may indicate maintenance challenges');
  }
  
  if (codeVelocity.avgIssueResponseTime < 24) {
    insights.push('⚡ Super responsive to issues - community feels heard!');
  } else if (codeVelocity.avgIssueResponseTime > 168) {
    insights.push('⏰ Slow response to issues - community engagement could improve');
  }
  
  if (qualityMetrics.documentationScore > 85) {
    insights.push('📚 Comprehensive documentation - easy for newcomers to contribute');
  } else if (qualityMetrics.documentationScore > 70) {
    insights.push('📖 Good documentation coverage - room for improvement');
  } else if (qualityMetrics.documentationScore < 50) {
    insights.push('📝 Documentation needs work - harder for new contributors');
  }
  
  if (qualityMetrics.securityScore === 100) {
    insights.push('🔒 No security vulnerabilities detected - well maintained!');
  } else if (qualityMetrics.securityScore < 70) {
    insights.push('🔐 Security vulnerabilities detected - urgent attention needed');
  } else if (qualityMetrics.securityScore < 90) {
    insights.push('⚠️ Minor security concerns - should be addressed soon');
  }
  
  if (qualityMetrics.maintenanceScore > 90) {
    insights.push('🔧 Actively maintained - recent commits show ongoing development');
  } else if (qualityMetrics.maintenanceScore < 40) {
    insights.push('⚠️ Repository appears stagnant - last commit was months ago');
  }
  
  if (codeVelocity.codeChurnRate > 70) {
    insights.push('♻️ High code churn detected - code may be unstable or refactoring heavily');
  } else if (codeVelocity.codeChurnRate < 30) {
    insights.push('✅ Stable codebase - low churn indicates mature, well-tested code');
  }
  
  if (codeVelocity.prThroughput > 30) {
    insights.push('💪 High PR throughput - very productive development team!');
  } else if (codeVelocity.prThroughput < 5) {
    insights.push('📊 Low PR activity - repository may benefit from more collaboration');
  }
  
  return insights.slice(0, 8);
}
