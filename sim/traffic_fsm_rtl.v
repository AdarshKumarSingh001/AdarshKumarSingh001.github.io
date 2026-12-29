`timescale 1ns/1ps
// ============================================================
// Traffic Light FSM — 3-State Moore Controller (RTL)
// Simulate: iverilog -o fsm.out traffic_fsm_rtl.v traffic_fsm_tb.v && vvp fsm.out
// ============================================================
module traffic_light_fsm (
    input  wire clk,
    input  wire rst_n,
    input  wire pedestrian,
    output reg  red, yellow, green
);
    localparam RED=2'd0, GREEN=2'd1, YELLOW=2'd2;
    localparam RED_T=10, GREEN_T=8, YELLOW_T=3;

    reg [1:0] state, next_state;
    reg [3:0] counter, timeout;

    // Block 1 -- state register + cycle counter
    always @(posedge clk or negedge rst_n) begin
        if (!rst_n) begin
            state <= RED; counter <= 0;
        end else if (pedestrian) begin
            state <= RED; counter <= 0;      // pedestrian override
        end else if (counter == timeout - 1) begin
            state <= next_state; counter <= 0;
        end else
            counter <= counter + 1;
    end

    // Block 2 -- next-state + timeout (combinational)
    always @(*) begin
        case (state)
            RED:     begin next_state = GREEN;  timeout = RED_T;    end
            GREEN:   begin next_state = YELLOW; timeout = GREEN_T;  end
            YELLOW:  begin next_state = RED;    timeout = YELLOW_T; end
            default: begin next_state = RED;    timeout = RED_T;    end
        endcase
    end

    // Moore one-hot outputs
    always @(*) begin
        red    = (state == RED);
        green  = (state == GREEN);
        yellow = (state == YELLOW);
    end
endmodule
