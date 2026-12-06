const LABELS = { aiCrawlability: "AI Crawlability", aiGuidance: "AI Guidance", structuredData: "Structured Data", metaSocial: "Meta & Social", contentQuality: "Content Quality", eeat: "E-E-A-T", brandEntity: "Brand & Entity", citationReadiness: "Citation Readiness", discoveryEndpoints: "Discovery", agentFriendliness: "Agent Friendly", freshness: "Freshness" };

export function renderRadarContainer() {
  return '<div class="stagger-section fade-in-delay-2 bg-[#1e2023] border border-[#222730] rounded-[8px] p-6 mb-8"><div class="max-w-md mx-auto"><canvas id="radarChart"></canvas></div></div>';
}

export async function initRadarChart(dimensions) {
  var canvas = document.getElementById("radarChart");
  if (!canvas) return null;
  var Chart = await getChartJs();
  var dimKeys = Object.keys(dimensions);
  var chart = new Chart(canvas, {
    type: "radar",
    data: {
      labels: dimKeys.map(function(k) { return LABELS[k] || k; }),
      datasets: [{
        label: "GEO Score",
        data: dimKeys.map(function(k) { var d = dimensions[k]; return d.percentage || 0; }),
        backgroundColor: "rgba(34, 197, 94, 0.14)",
        borderColor: "#4be277",
        borderWidth: 2,
        pointBackgroundColor: "#4be277",
        pointBorderColor: "#111317",
        pointBorderWidth: 1.5,
        pointRadius: 4,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      scales: {
        r: {
          beginAtZero: true,
          max: 100,
          ticks: { display: false, stepSize: 20 },
          grid: { color: "#222730" },
          angleLines: { color: "#222730" },
          pointLabels: { color: "#a1a1aa", font: { size: 11, family: "'JetBrains Mono', ui-monospace, monospace" } }
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "#0c0e11",
          titleColor: "#e2e2e6",
          bodyColor: "#e2e2e6",
          borderColor: "#3d4a3d",
          borderWidth: 1,
          padding: 10,
          displayColors: false
        }
      }
    }
  });
  return chart;
}

async function getChartJs() {
  var mod = await import('chart.js');
  var Chart = mod.Chart;
  var registerables = mod.registerables;
  Chart.register(...registerables);
  return Chart;
}
