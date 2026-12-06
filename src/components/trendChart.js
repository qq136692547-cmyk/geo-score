export function renderTrendContainer() {
  return '<div id="trend-section" class="stagger-section fade-in-delay-4 bg-[#1e2023] border border-[#222730] rounded-[8px] p-6 mb-8" style="opacity:0;display:none">' +
    '<h2 class="text-lg font-semibold text-[#e2e2e6] mb-4">Score History</h2>' +
    '<div class="max-w-xl mx-auto"><canvas id="trendChart"></canvas></div>' +
    '<p class="text-xs font-mono text-[#a1a1aa] text-center mt-3">Score trend for this URL over time</p>' +
  '</div>';
}

export async function initTrendChart(urlHistory) {
  var canvas = document.getElementById("trendChart");
  if (!canvas || !urlHistory || urlHistory.length < 2) {
    var section = document.getElementById("trend-section");
    if (section) section.style.display = "none";
    return null;
  }
  var section = document.getElementById("trend-section");
  if (section) section.style.display = "block";
  var Chart = await getChartJs();
  var reversed = urlHistory.slice().reverse();
  var chart = new Chart(canvas, {
    type: "line",
    data: {
      labels: reversed.map(function(e) {
        var d = new Date(e.timestamp);
        return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
      }),
      datasets: [{
        label: "Score",
        data: reversed.map(function(e) { return e.score; }),
        borderColor: "#4be277",
        backgroundColor: "rgba(34, 197, 94, 0.12)",
        fill: true,
        tension: 0.3,
        pointBackgroundColor: reversed.map(function(e) {
          return e.score >= 86 ? "#4be277" : e.score >= 68 ? "#96d59d" : e.score >= 36 ? "#f59e0b" : "#ef4444";
        }),
        pointRadius: 4,
        pointBorderColor: "#111317",
        pointBorderWidth: 1.5,
        borderWidth: 2,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      scales: {
        x: {
          ticks: { color: "#a1a1aa", font: { size: 10, family: "'JetBrains Mono', ui-monospace, monospace" } },
          grid: { color: "#222730" }
        },
        y: {
          min: 0, max: 100,
          ticks: { color: "#a1a1aa", font: { size: 10, family: "'JetBrains Mono', ui-monospace, monospace" }, stepSize: 20 },
          grid: { color: "#222730" }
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
          displayColors: false,
          callbacks: {
            label: function(ctx) { return "Score: " + ctx.parsed.y + "/100"; }
          }
        }
      }
    }
  });
  return chart;
}

async function getChartJs() {
  var mod = await import("chart.js");
  var Chart = mod.Chart;
  var registerables = mod.registerables;
  Chart.register(...registerables);
  return Chart;
}
