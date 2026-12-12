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
            maxNumTokens = 1024,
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
          conversation = candidate.createConversation(ConversationConfig(
            systemInstruction = Contents.of(
              "You are a model that can do function calling with the following functions. " +
                "Whenever the user asks to list, show, or retrieve " +
                "their appliances, call getHomeAppliances with no arguments to fetch fresh data. " +
                "Do this for every such user request, even if the same request was made earlier " +
                "or appliance data is already in the conversation. After the tool responds, " +
                "answer using that result; do not call it again for the same request unless the user asks. " +
                "The user is already signed in. No user name, ID, or other input is needed for this tool. " +
                "If the tool fails, report the error instead of presenting old data as current."
            ),
            tools = listOf(tool(applianceTool)),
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
