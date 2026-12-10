package expo.modules.litertlm

import android.net.Uri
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
          // Expose tool-call output without dispatching any real actions.
          conversation = candidate.createConversation(ConversationConfig(automaticToolCalling = false))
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
          val textOutput = response.toString()
          val toolOutput = response.toolCalls.joinToString("\n") { call ->
            "${call.name}(${call.arguments})"
          }
          promise.resolve(listOf(textOutput, toolOutput).filter { it.isNotBlank() }.joinToString("\n"))
        } catch (error: Exception) {
          promise.reject("ERR_GENERATION", error.message ?: "Could not generate a response", error)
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

  private fun release() {
    // Always clear ownership, even if the native runtime fails during teardown.
    runCatching { conversation?.close() }
    conversation = null
    runCatching { engine?.close() }
    engine = null
    session = null
  }
}
