package expo.modules.litertlm

import android.net.Uri
import com.google.ai.edge.litertlm.Content
import com.google.ai.edge.litertlm.Contents
import com.google.ai.edge.litertlm.Message
import com.google.ai.edge.litertlm.OpenApiTool
import com.google.ai.edge.litertlm.tool
import com.google.gson.JsonParser
import com.google.ai.edge.litertlm.Backend
import com.google.ai.edge.litertlm.Conversation
import com.google.ai.edge.litertlm.ConversationConfig
import com.google.ai.edge.litertlm.Engine
import com.google.ai.edge.litertlm.EngineConfig
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.util.UUID
import java.util.concurrent.Executors

class LiteRtLmModule : Module() {
  // All engine operations, including teardown, run in order off the UI thread.
  private val worker = Executors.newSingleThreadExecutor()
  private var engine: Engine? = null
  private var conversation: Conversation? = null
  private var session: String? = null

  override fun definition() = ModuleDefinition {
    Name("LiteRtLm")

    AsyncFunction("initialize") { uri: String, promise: Promise ->
      worker.execute {
        try {
          release()
          val parsed = Uri.parse(uri)
          require(parsed.scheme == "file") { "The model must be a local file." }
          val path = requireNotNull(parsed.path)
          require(File(path).isFile) { "The model file was not found." }
          val context = requireNotNull(appContext.reactContext)
          val candidate = Engine(EngineConfig(
            modelPath = path,
            backend = Backend.CPU(),
            cacheDir = context.cacheDir.absolutePath,
            maxNumTokens = 2048,
          ))
          engine = candidate
          candidate.initialize()
          val applianceTool = object : OpenApiTool {
            override fun getToolDescriptionJsonString() = """
              {"name":"getHomeAppliances","description":"Get all Home Connect appliances available to the signed-in user, including their connection status.","parameters":{"type":"object","properties":{},"required":[]}}
            """.trimIndent()
            override fun execute(paramsJsonString: String): String =
              error("Tools must be dispatched by the application.")
          }
          val programsTool = object : OpenApiTool {
            override fun getToolDescriptionJsonString() = """
              {
                "name": "getAppliancePrograms",
                "description": "List all programs supported by one appliance.",
                "parameters": {
                  "type": "object",
                  "properties": {
                    "haId": {"type": "string", "description": "Exact haId from getHomeAppliances"}
                  },
                  "required": ["haId"]
                }
              }
            """.trimIndent()
            override fun execute(paramsJsonString: String): String =
              error("Tools must be dispatched by the application.")
          }
          val programTool = object : OpenApiTool {
            override fun getToolDescriptionJsonString() = """
              {
                "name": "getApplianceProgram",
                "description": "Read one available program and its options and constraints.",
                "parameters": {
                  "type": "object",
                  "properties": {
                    "haId": {"type": "string", "description": "Exact haId from getHomeAppliances"},
                    "programId": {"type": "string", "description": "Exact program key from getAppliancePrograms"}
                  },
                  "required": ["haId", "programId"]
                }
              }
            """.trimIndent()
            override fun execute(paramsJsonString: String): String =
              error("Tools must be dispatched by the application.")
          }
          val statusesTool = object : OpenApiTool {
            override fun getToolDescriptionJsonString() = """
              {
                "name": "getApplianceStatuses",
                "description": "Read all current status entries for one appliance.",
                "parameters": {
                  "type": "object",
                  "properties": {
                    "haId": {"type": "string", "description": "Exact haId from getHomeAppliances"}
                  },
                  "required": ["haId"]
                }
              }
            """.trimIndent()
            override fun execute(paramsJsonString: String): String =
              error("Tools must be dispatched by the application.")
          }
          val statusTool = object : OpenApiTool {
            override fun getToolDescriptionJsonString() = """
              {
                "name": "getApplianceStatus",
                "description": "Read one current appliance state.",
                "parameters": {
                  "type": "object",
                  "properties": {
                    "haId": {"type": "string", "description": "Exact haId from getHomeAppliances"},
                    "state": {"type": "string", "enum": [
                      "BSH.Common.Status.OperationState",
                      "BSH.Common.Status.DoorState",
                      "BSH.Common.Status.RemoteControlActive",
                      "BSH.Common.Status.RemoteControlStartAllowed",
                      "BSH.Common.Status.LocalControlActive",
                      "BSH.Common.Setting.PowerState"
                    ]}
                  },
                  "required": ["haId", "state"]
                }
              }
            """.trimIndent()
            override fun execute(paramsJsonString: String): String =
              error("Tools must be dispatched by the application.")
          }
          conversation = candidate.createConversation(ConversationConfig(
            systemInstruction = Contents.of(
              "You are a model that can do function calling with the following functions. " +
                "The user is signed in. For each appliance list or connectivity request, call getHomeAppliances with no arguments. " +
                "For a list of programs or cycles, call getAppliancePrograms with only haId. " +
                "For one program or its options, call getApplianceProgram with haId and programId. If the key is unknown, first call getAppliancePrograms for that appliance. Ask if ambiguous. " +
                "For an overall status or multiple statuses, call getApplianceStatuses with only haId. " +
                "For a single operation, door, control or power question, call getApplianceStatus with haId and the full state key. " +
                "If haId is unknown, first call getHomeAppliances and use the matching haId. Ask if ambiguous. " +
                "Fetch fresh data for each user request. Answer from the results without repeating identical calls. " +
                "Report errors instead of using stale data."
            ),
            tools = listOf(tool(applianceTool), tool(statusTool), tool(statusesTool), tool(programsTool), tool(programTool)),
            automaticToolCalling = false,
          ))
          session = UUID.randomUUID().toString()
          promise.resolve(session)
        } catch (error: Exception) {
          release()
          promise.reject("ERR_MODEL_LOAD", error.message ?: "Could not initialize LiteRT-LM", error)
        }
      }
    }

    AsyncFunction("sendMessage") { id: String, text: String, promise: Promise ->
      worker.execute {
        try {
          check(session == id) { "This chat session has ended." }
          require(text.isNotBlank()) { "Enter a message." }
          val chat = checkNotNull(conversation) { "The model is not ready." }
          val response = chat.sendMessage(text, maxOutputToken = 256)
          promise.resolve(serialize(response))
        } catch (error: Exception) {
          promise.reject("ERR_GENERATION", error.message ?: "Could not generate a response", error)
        }
      }
    }

    AsyncFunction("sendToolResults") { id: String, results: String, promise: Promise ->
      worker.execute {
        try {
          check(session == id) { "This chat session has ended." }
          val chat = checkNotNull(conversation) { "The model is not ready." }
          val contents = JsonParser.parseString(results).asJsonArray.map { entry ->
            val result = entry.asJsonObject
            Content.ToolResponse(result.get("name").asString, result.get("response"))
          }
          val response = chat.sendMessage(Message.tool(Contents.of(contents)), maxOutputToken = 256)
          promise.resolve(serialize(response))
        } catch (error: Exception) {
          promise.reject("ERR_GENERATION", error.message ?: "Could not process tool results", error)
        }
      }
    }

    AsyncFunction("dispose") { id: String, promise: Promise ->
      worker.execute {
        if (session == id) release()
        promise.resolve(null)
      }
    }

    OnDestroy {
      worker.execute { release() }
      worker.shutdown()
    }
  }

  private fun serialize(message: Message): Map<String, Any> = mapOf(
    "text" to message.toString(),
    "toolCalls" to message.toolCalls.map { call ->
      mapOf("name" to call.name, "arguments" to call.arguments)
    },
  )

  private fun release() {
    // Always clear ownership, even if the native runtime fails during teardown.
    runCatching { conversation?.close() }
    conversation = null
    runCatching { engine?.close() }
    engine = null
    session = null
  }
}
