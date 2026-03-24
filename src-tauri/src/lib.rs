use serde::{Deserialize, Serialize};
use std::sync::Once;
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};

static ENV_INIT: Once = Once::new();

fn load_env_once() {
    ENV_INIT.call_once(|| {
        for candidate in [".env", ".env.local", "src-tauri/.env", "src-tauri/.env.local"] {
            let _ = dotenvy::from_filename(candidate);
        }
    });
}

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[tauri::command]
async fn create_window(
    app: tauri::AppHandle,
    label: String,
    title: String,
    url: String,
    width: f64,
    height: f64,
) -> Result<String, String> {
    if let Some(existing_window) = app.get_webview_window(&label) {
        existing_window.set_focus().map_err(|e| e.to_string())?;
        return Ok(format!("Window '{}' already exists and was focused", label));
    }

    let window = WebviewWindowBuilder::new(&app, &label, WebviewUrl::App(url.into()))
        .title(&title)
        .inner_size(width, height)
        .resizable(true)
        .decorations(false)
        .center()
        .build()
        .map_err(|e| format!("Failed to create window: {e}"))?;

    window.set_focus().map_err(|e| e.to_string())?;
    Ok(format!("Window '{}' created successfully", label))
}

#[derive(Debug, Serialize, Deserialize)]
struct AiTask {
    text: String,
    #[serde(default)]
    priority: Option<String>,
    #[serde(default)]
    estimate: Option<u32>,
    #[serde(default)]
    category: Option<String>,
    #[serde(default)]
    subtasks: Option<Vec<String>>,
}

#[derive(Debug, Serialize)]
struct ChatRequest {
    model: String,
    temperature: f32,
    messages: Vec<ChatMessage>,
}

#[derive(Debug, Serialize, Deserialize)]
struct ChatMessage {
    role: String,
    content: String,
}

#[derive(Debug, Deserialize)]
struct ChatResponse {
    choices: Vec<ChatChoice>,
}

#[derive(Debug, Deserialize)]
struct ChatChoice {
    message: ChatMessage,
}

fn parse_ai_tasks(content: &str) -> Result<Vec<AiTask>, String> {
    if let Ok(tasks) = serde_json::from_str::<Vec<AiTask>>(content) {
        return Ok(tasks);
    }

    let start = content
        .find('[')
        .ok_or_else(|| "Could not locate JSON array in model response.".to_string())?;
    let end = content
        .rfind(']')
        .ok_or_else(|| "Could not locate JSON array end in model response.".to_string())?;

    if end < start {
        return Err("Model response JSON range was invalid.".to_string());
    }

    let json_slice = &content[start..=end];
    serde_json::from_str::<Vec<AiTask>>(json_slice)
        .map_err(|e| format!("Failed to parse AI task JSON: {e}"))
}

#[tauri::command]
async fn generate_tasks_with_ai(input: String) -> Result<Vec<AiTask>, String> {
    load_env_once();

    if input.trim().is_empty() {
        return Err("Input cannot be empty.".to_string());
    }

    let api_key = std::env::var("LLM_API_KEY")
        .or_else(|_| std::env::var("OPENAI_API_KEY"))
        .map_err(|_| "Missing LLM_API_KEY (or OPENAI_API_KEY) in backend environment.".to_string())?;

    let endpoint = std::env::var("LLM_API_URL")
        .unwrap_or_else(|_| "https://api.openai.com/v1/chat/completions".to_string());
    let model = std::env::var("LLM_MODEL").unwrap_or_else(|_| "gpt-4o-mini".to_string());

    let request = ChatRequest {
        model,
        temperature: 0.2,
        messages: vec![
            ChatMessage {
                role: "system".to_string(),
                content: "You convert a user brain dump into actionable todo items. Return ONLY valid JSON as an array. Each item: {text, priority, estimate, category, subtasks}. Priority must be one of urgent|high|medium|low. estimate must be minutes as number. subtasks must be an array of short strings.".to_string(),
            },
            ChatMessage {
                role: "user".to_string(),
                content: format!("Convert this into an ordered task list, dividing up tasks by the use of commas[,]: {input}"),
            },
        ],
    };

    let client = reqwest::Client::new();
    let response = client
        .post(endpoint)
        .bearer_auth(api_key)
        .json(&request)
        .send()
        .await
        .map_err(|e| format!("LLM request failed: {e}"))?;

    let status = response.status();
    if !status.is_success() {
        let body = response.text().await.unwrap_or_default();
        return Err(format!("LLM request failed ({status}): {body}"));
    }

    let payload = response
        .json::<ChatResponse>()
        .await
        .map_err(|e| format!("Could not decode LLM response: {e}"))?;

    let content = payload
        .choices
        .first()
        .map(|choice| choice.message.content.as_str())
        .ok_or_else(|| "LLM returned no choices.".to_string())?;

    let tasks = parse_ai_tasks(content)?;
    if tasks.is_empty() {
        return Err("LLM returned an empty task list.".to_string());
    }

    Ok(tasks)
}
    

// DEFAULT ANDRIOD ENTRY POINT
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    load_env_once();

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_clipboard_manager::init())
        .invoke_handler(tauri::generate_handler![
            greet,
            create_window,
            generate_tasks_with_ai
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

