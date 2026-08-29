import { sleep } from "@/lib/utils";
import { BaseAdapter } from "../base";
import type { ICollaborationAdapter } from "../interfaces";

/** Mock collaboration adapter — models a Slack/Teams webhook. */
export class MockCollaborationAdapter
  extends BaseAdapter
  implements ICollaborationAdapter
{
  readonly category = "collaboration" as const;

  async postMessage(channel: string, message: string): Promise<void> {
    await sleep(150);
    console.info(`[mock:slack] #${channel}: ${message}`);
  }
}
