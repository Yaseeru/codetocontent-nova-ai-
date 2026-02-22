import { BedrockRuntimeClient, ConverseCommand, ConverseCommandInput, ConverseCommandOutput } from '@aws-sdk/client-bedrock-runtime';
import { LoggerService, LogLevel } from './LoggerService';

const logger = LoggerService.getInstance();

export interface NovaGenerateParams {
     prompt: string;
     temperature?: number;
     maxTokens?: number;
     topP?: number;
     systemPrompt?: string;
}

export interface NovaResponse {
     text: string;
     inputTokens: number;
     outputTokens: number;
     totalTokens: number;
}

/**
 * Service for interacting with Amazon Nova AI models via AWS Bedrock
 * Supports both API key and IAM credential authentication
 */
export class NovaService {
     private client: BedrockRuntimeClient;
     private modelId: string;

     constructor(modelOverride?: string) {
          const region = process.env.AWS_BEDROCK_REGION || 'us-east-1';
          this.modelId = modelOverride || process.env.AWS_BEDROCK_MODEL_ID || 'us.amazon.nova-pro-v1:0';

          // Initialize client with authentication
          const clientConfig: any = {
               region,
          };

          // Option A: API Key authentication (AWS_BEARER_TOKEN_BEDROCK is auto-detected by SDK)
          if (process.env.AWS_BEARER_TOKEN_BEDROCK) {
               logger.log(LogLevel.INFO, 'Initializing Nova with API key authentication', {
                    region,
                    modelId: this.modelId
               });
          }
          // Option B: IAM credentials
          else if (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) {
               clientConfig.credentials = {
                    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
                    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
               };
               logger.log(LogLevel.INFO, 'Initializing Nova with IAM credentials', {
                    region,
                    modelId: this.modelId
               });
          } else {
               logger.log(LogLevel.WARN, 'No explicit credentials provided, will attempt to use default credential chain');
          }

          this.client = new BedrockRuntimeClient(clientConfig);
     }

     /**
      * Generate content using Amazon Nova
      */
     async generateContent(params: NovaGenerateParams): Promise<NovaResponse> {
          const {
               prompt,
               temperature = 0.8,
               maxTokens = 4096,
               topP = 0.9,
               systemPrompt
          } = params;

          try {
               // Build the request
               const input: ConverseCommandInput = {
                    modelId: this.modelId,
                    messages: [
                         {
                              role: 'user',
                              content: [{ text: prompt }]
                         }
                    ],
                    inferenceConfig: {
                         temperature,
                         maxTokens,
                         topP
                    }
               };

               // Add system prompt if provided
               if (systemPrompt) {
                    input.system = [{ text: systemPrompt }];
               }

               // Call Nova API
               const command = new ConverseCommand(input);
               const response: ConverseCommandOutput = await this.client.send(command);

               // Extract response text
               const outputMessage = response.output?.message;
               if (!outputMessage || !outputMessage.content || outputMessage.content.length === 0) {
                    throw new Error('Nova API returned empty response');
               }

               const textContent = outputMessage.content.find(c => 'text' in c);
               if (!textContent || !('text' in textContent)) {
                    throw new Error('Nova API response missing text content');
               }

               // Extract token usage
               const usage = response.usage;
               const inputTokens = usage?.inputTokens || 0;
               const outputTokens = usage?.outputTokens || 0;

               return {
                    text: (textContent.text || '').trim(),
                    inputTokens,
                    outputTokens,
                    totalTokens: inputTokens + outputTokens
               };

          } catch (error: any) {
               logger.log(LogLevel.ERROR, 'Nova API error', {
                    error: error.message,
                    errorName: error.name,
                    modelId: this.modelId,
                    stack: error.stack
               });

               // Handle specific errors
               if (error.name === 'ThrottlingException' || error.message?.includes('429')) {
                    throw new Error('Nova API rate limit exceeded. Please try again later.');
               }
               if (error.name === 'AccessDeniedException' || error.message?.includes('403')) {
                    throw new Error('Nova API access denied. Check your credentials and model access in Bedrock console.');
               }
               if (error.name === 'ValidationException') {
                    throw new Error(`Nova API validation error: ${error.message}`);
               }
               if (error.name === 'ResourceNotFoundException') {
                    throw new Error(`Nova model not found: ${this.modelId}. Check model ID and region.`);
               }

               throw new Error(`Nova API error: ${error.message || 'Unknown error'}`);
          }
     }

     /**
      * Get the current model ID
      */
     getModelId(): string {
          return this.modelId;
     }
}
