
const fs = require("node:fs/promises");
const path = require("node:path");

// --------------------------------------------------
// Einstellungen
// --------------------------------------------------

const apiUrl = "https://fumbbl.com/api/boxtrophy/standings";

const outputFolder = __dirname;

const wantedRaces = [
    "Dark Elf",
    "High Elf",
    "Wood Elf",
    "Elven Union"
];

const coachesToProcess = Infinity;

// --------------------------------------------------
// Hilfsfunktionen
// --------------------------------------------------

function escapeHtml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function formatNumber(value) {
    return Number(value || 0).toLocaleString("en-US", {
        maximumFractionDigits: 2
    });
}

// --------------------------------------------------
// Daten abrufen
// --------------------------------------------------

async function main() {
    console.log("Retrieving current FUMBBL Blackbox Trophy standings...");

    const response = await fetch(apiUrl);

    if (!response.ok) {
        throw new Error(`FUMBBL API error: ${response.status}`);
    }

    const data = await response.json();

    // Zeitpunkt des Datenabrufs
    const retrieveDate = new Date();

    const months = [
        "Jan", "Feb", "Mar", "Apr", "May", "Jun",
        "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
    ];

    const day = String(retrieveDate.getDate()).padStart(2, "0");
    const month = months[retrieveDate.getMonth()];
    const year = retrieveDate.getFullYear();
    const hours = String(retrieveDate.getHours()).padStart(2, "0");
    const minutes = String(retrieveDate.getMinutes()).padStart(2, "0");

    const retrieveTimestamp =
        `${day} ${month} ${year} ${hours}:${minutes} [servertime]`;

    // --------------------------------------------------
    // Teams filtern und Coaches zusammenfassen
    // --------------------------------------------------

    const coachMap = new Map();

    const coaches = data.slice(0, coachesToProcess);

    for (const coach of coaches) {
        for (const team of coach.teams || []) {

            if (
                wantedRaces.includes(team.race) &&
                Number(team.score) > 0
            ) {
                const isRacelead =
                    Array.isArray(coach.raceleads) &&
                    coach.raceleads.includes(team.logo);

                const teamData = {
                    ...team,
                    "Coach-Name": coach.name,
                    "Racelead": isRacelead ? "Yes" : "No"
                };

                if (!coachMap.has(coach.name)) {
                    coachMap.set(coach.name, {
                        Name: coach.name,
                        Score: 0,
                        Games: 0,
                        Wins: 0,
                        Ties: 0,
                        Losses: 0,
                        Raceleads: 0,
                        Teams: []
                    });
                }

                const coachData = coachMap.get(coach.name);

                coachData.Score += Number(team.score || 0);
                coachData.Games += Number(team.games || 0);
                coachData.Wins += Number(team.wins || 0);
                coachData.Ties += Number(team.ties || 0);
                coachData.Losses += Number(team.losses || 0);

                if (teamData.Racelead === "Yes") {
                    coachData.Raceleads++;
                }

                coachData.Teams.push(teamData);
            }
        }
    }

    // Coaches ohne positive Punktzahl ausschließen
    const sortedCoaches = Array.from(coachMap.values())
        .filter(coach => coach.Score > 0);

    // Nach Punktzahl absteigend sortieren
    sortedCoaches.sort((a, b) => b.Score - a.Score);

    const totalTeams = sortedCoaches.reduce(
        (total, coach) => total + coach.Teams.length,
        0
    );

    // --------------------------------------------------
    // HTML erzeugen
    // --------------------------------------------------

    const title = "FUMBBL Blackbox Trophy Standings - OnlyElfs";

    let htmlRows = "";

    sortedCoaches.forEach((coach, index) => {
        const coachId = `coach-${index}`;

        htmlRows += `
            <tr class="coach-row" onclick="toggleCoach('${coachId}')">
                <td>${index + 1}</td>
                <td class="coach-name">${escapeHtml(coach.Name)}</td>
                <td>${coach.Raceleads}</td>
                <td>${coach.Games}</td>
                <td>${coach.Wins}</td>
                <td>${coach.Ties}</td>
                <td>${coach.Losses}</td>
                <td>${formatNumber(coach.Score)}</td>
            </tr>
        `;

        coach.Teams.forEach(team => {
            const teamUrl = `https://fumbbl.com/t/${encodeURIComponent(team.id)}`;

            htmlRows += `
                <tr class="team-row ${coachId}" style="display: none;">
                    <td></td>
                    <td class="team-name">
                        <a href="${teamUrl}" target="_blank">
                            ${escapeHtml(team.race)}
                        </a>
                    </td>
                    <td>${team.Racelead}</td>
                    <td>${formatNumber(team.games)}</td>
                    <td>${formatNumber(team.wins)}</td>
                    <td>${formatNumber(team.ties)}</td>
                    <td>${formatNumber(team.losses)}</td>
                    <td>${formatNumber(team.score)}</td>
                </tr>
            `;
        });
    });

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(title)}</title>

<style>
    body {
        font-family: Arial, sans-serif;
        margin: 20px;
        background: #f4f4f4;
        color: #222;
    }

    h1 {
        font-size: 24px;
        margin-bottom: 8px;
    }

    .info {
        font-size: 12px;
        color: #555;
        margin-bottom: 18px;
    }

    table {
        border-collapse: collapse;
        width: 100%;
        background: white;
    }

    th, td {
        padding: 7px 9px;
        border-bottom: 1px solid #ddd;
        text-align: center;
        font-size: 13px;
    }

    th {
        background: #333;
        color: white;
    }

    .coach-row {
        background: #e8e8e8;
        font-weight: bold;
        cursor: pointer;
    }

    .coach-row:hover {
        background: #d8d8d8;
    }

    .coach-name, .team-name {
        text-align: left;
    }

    .team-row {
        background: #fff;
    }

    .team-row td:first-child {
        border-left: 4px solid #bbb;
    }

    a {
        color: #245b8f;
        text-decoration: none;
    }

    a:hover {
        text-decoration: underline;
    }
</style>
</head>

<body>

<h1>${escapeHtml(title)}</h1>

<div class="info">
    Coaches: ${sortedCoaches.length}
    |
    Teams: ${totalTeams}
    |
    Only coaches and teams with Score > 0 included
    |
    Rosters: ${wantedRaces.join(", ")}
    |
    Data retrieved: ${retrieveTimestamp}
</div>

<table>
    <thead>
        <tr>
            <th>#</th>
            <th>Coach / Roster</th>
            <th>Roster Lead</th>
            <th>Games</th>
            <th>Win</th>
            <th>Draw</th>
            <th>Lose</th>
            <th>Score</th>
        </tr>
    </thead>
    <tbody>
        ${htmlRows}
    </tbody>
</table>

<script>
function toggleCoach(coachId) {
    const rows = document.querySelectorAll(".team-row");
    const selectedRows = document.querySelectorAll("." + coachId);

    const isOpen =
        selectedRows.length > 0 &&
        selectedRows[0].style.display !== "none";

    // Zunächst alle Teamzeilen schließen
    rows.forEach(row => {
        row.style.display = "none";
    });

    // Nur die ausgewählte Gruppe öffnen,
    // sofern sie vorher geschlossen war
    if (!isOpen) {
        selectedRows.forEach(row => {
            row.style.display = "table-row";
        });
    }
}
</script>

</body>
</html>`;

    // --------------------------------------------------
    // HTML-Datei im Root-Verzeichnis speichern
    // --------------------------------------------------

    const htmlPath = path.join(outputFolder, "standings.html");

    await fs.writeFile(htmlPath, html, "utf8");

    console.log("");
    console.log("Finished!");
    console.log(`Coaches: ${sortedCoaches.length}`);
    console.log(`Teams: ${totalTeams}`);
    console.log(`Data retrieved: ${retrieveTimestamp}`);
    console.log(`Output folder: ${outputFolder}`);
}

// --------------------------------------------------
// Script starten
// --------------------------------------------------

main().catch(error => {
    console.error("An error occurred:");
    console.error(error);
    process.exitCode = 1;
});
