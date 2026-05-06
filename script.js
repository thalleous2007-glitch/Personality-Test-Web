// ================= GLOBAL =================
let allQuestions = [];
let currentQuestions = [];
let peopleData = [];
let savedAnswers = [];

// ================= SCREEN =================
function showScreen(id) {
    document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
    document.getElementById(id).classList.add("active");
}

function goToSetup() {
    showScreen("setup");
}

// ================= VALIDATE INPUT =================
const input = document.getElementById("num-questions");
const btn = document.getElementById("start-btn");

if (input) {
    input.addEventListener("input", () => {
        let val = parseInt(input.value);
        btn.disabled = !(val >= 1 && val <= 100);
    });
}

// ================= LOAD FILE =================
async function loadQuestions(filename) {
    let res = await fetch(filename);
    let text = await res.text();

    let lines = text.split("\n");
    let questions = [];

    lines.forEach(line => {
        if (!line.trim()) return;

        let pos = line.search(/[A-Z]:/);

        let questionText = line.substring(0, pos).trim();
        let factorsStr = line.substring(pos).trim();

        let factors = {};
        let parts = factorsStr.split(",");

        parts.forEach(p => {
            let trait = p[0];
            let value = parseInt(p.substring(2));
            factors[trait] = value;
        });

        questions.push({ text: questionText, factors });
    });

    return questions;
}

async function loadPeople(filename) {
    let res = await fetch(filename);
    let text = await res.text();

    let lines = text.split("\n");
    let people = [];

    lines.forEach(line => {
        if (!line.trim()) return;

        let dotPos = line.indexOf(".");
        if (dotPos === -1) return;

        let name = line.substring(0, dotPos);
        let factorsStr = line.substring(dotPos + 1).trim();

        let scores = {};
        let parts = factorsStr.split(" ");

        parts.forEach(p => {
            if (!p) return;
            let trait = p[0];
            let value = parseInt(p.substring(2));
            scores[trait] = value;
        });

        people.push({ name, scores });
    });

    return people;
}

// ================= HELPER =================
function getPeopleFile(choice) {
    switch (choice) {
        case 1: return "BabyAnimals.people";
        case 2: return "Brooklyn99.people";
        case 3: return "Disney.people";
        case 4: return "Hogwarts.people";
        case 5: return "MyersBriggs.people";
        case 6: return "SesameStreet.people";
        case 7: return "StarWars.people";
        case 8: return "vegetables.people";
    }
}

function randomInteger(low, high) {
    return Math.floor(Math.random() * (high - low + 1)) + low;
}

function getRandomQuestions(n) {
    let copy = [...allQuestions];
    let result = [];

    for (let i = 0; i < n; i++) {
        if (copy.length === 0) break;

        let index = randomInteger(0, copy.length - 1);
        result.push(copy[index]);
        copy.splice(index, 1);
    }

    return result;
}

// ================= RENDER =================
function renderQuestions(questions) {
    const container = document.getElementById("quiz-container");
    container.innerHTML = "";

    const labels = [
        "Hoàn toàn đồng ý",
        "Đồng ý một phần",
        "Trung lập",
        "Không đồng ý một phần",
        "Hoàn toàn không đồng ý"
    ];

    questions.forEach((q, index) => {
        let div = document.createElement("div");

        div.innerHTML = `
            <p><b>${index + 1}. ${q.text}</b></p>

            <div class="answers">
                ${labels.map((text, i) => `
                    <label>
                        <input type="radio" name="q${index}" value="${i+1}" onchange="updateProgress()">
                        <span>${text}</span>
                    </label>
                `).join("")}
            </div>
            <hr>
        `;

        container.appendChild(div);
    });
}

// ================= LOGIC =================
function convertAns(choice) {
    switch (parseInt(choice)) {
        case 1: return 2;
        case 2: return 1;
        case 3: return 0;
        case 4: return -1;
        case 5: return -2;
        default: return 0;
    }
}

function getAnswers() {
    let answers = [];

    for (let i = 0; i < currentQuestions.length; i++) {
        let selected = document.querySelector(`input[name="q${i}"]:checked`);

        if (!selected) {
            alert("Bạn chưa trả lời hết!");
            return null;
        }

        answers.push({
            question: currentQuestions[i],
            answer: convertAns(selected.value)
        });
    }

    return answers;
}

function scoresFrom(answers) {
    let scores = {};

    answers.forEach(pair => {
        let q = pair.question;
        let ans = pair.answer;

        for (let trait in q.factors) {
            let value = q.factors[trait];
            scores[trait] = (scores[trait] || 0) + value * ans;
        }
    });

    return scores;
}

function normalize(scores) {
    let res = {};
    let sum = 0;

    for (let t in scores) {
        sum += scores[t] * scores[t];
    }

    let length = Math.sqrt(sum);
    if (length === 0) return res;

    for (let t in scores) {
        res[t] = scores[t] / length;
    }

    return res;
}

function cosineSimilarityOf(a, b) {
    let sum = 0;

    for (let key in a) {
        if (b[key] !== undefined) {
            sum += a[key] * b[key];
        }
    }

    return sum;
}

function mostSimilarTo(scores) {
    let userVector = normalize(scores);

    let best = -Infinity;
    let bestPerson = null;

    peopleData.forEach(p => {
        let personVector = normalize(p.scores);
        let sim = cosineSimilarityOf(userVector, personVector);

        if (sim > best) {
            best = sim;
            bestPerson = p;
        }
    });

    return bestPerson;
}

// ================= FLOW =================
async function startQuiz() {
    let n = parseInt(document.getElementById("num-questions").value);

    allQuestions = await loadQuestions("questions.txt");
    currentQuestions = getRandomQuestions(n);

    renderQuestions(currentQuestions);

    showScreen("quiz");
}

function goToTopic() {
    let answers = getAnswers();
    if (!answers) return;

    savedAnswers = answers;
    showScreen("topic");
}

async function submitQuiz() {
    let topic = parseInt(document.getElementById("topic-select").value);

    let file = getPeopleFile(topic);
    peopleData = await loadPeople(file);

    let scores = scoresFrom(savedAnswers);
    let result = mostSimilarTo(scores);

    document.getElementById("result-text").innerText =
        "Bạn giống nhất với: " + result.name;

    showScreen("result");
}