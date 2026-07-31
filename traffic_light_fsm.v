// ============================================================
// Traffic Light FSM — 3-state Moore machine, configurable
// timeouts, pedestrian override
// Portfolio project: "Traffic Light FSM" (Medium)
// ============================================================
// Design decision: `timeout` is set inside the combinational
// block instead of hardcoded per-branch counters — adding a
// state only needs one case line, and the pedestrian override
// needed zero restructuring of the counter logic.
// ============================================================

module traffic_light_fsm (
    input  wire       clk,
    input  wire       rst_n,
    input  wire       pedestrian,
    output reg        red, yellow, green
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
            state <= RED; counter <= 0;      // override
        end else if (counter == timeout-1) begin
            state <= next_state; counter <= 0;
        end else
            counter <= counter + 1;
    end

    // Block 2 -- next-state + timeout (combinational)
    always @(*) begin
        case (state)
            RED:    begin next_state=GREEN;  timeout=RED_T;    end
            GREEN:  begin next_state=YELLOW; timeout=GREEN_T;  end
            YELLOW: begin next_state=RED;    timeout=YELLOW_T; end
            default:begin next_state=RED;    timeout=RED_T;    end
        endcase
    end

    // Moore outputs -- decoded straight from state, one-hot lamps
    always @(*) begin
        red    = (state == RED);
        green  = (state == GREEN);
        yellow = (state == YELLOW);
    end
endmodule


// ------------------------------------------------------------
// Clocked testbench stimulus
// ------------------------------------------------------------
module tb_traffic_light_fsm;
    reg clk = 0, rst_n = 0, pedestrian = 0;
    wire red, yellow, green;

    traffic_light_fsm dut (.clk(clk), .rst_n(rst_n), .pedestrian(pedestrian),
                            .red(red), .yellow(yellow), .green(green));

    always #5 clk = ~clk;

    initial begin
        rst_n = 0; #12 rst_n = 1;
        #200 pedestrian = 1;   // force an override mid-cycle
        #10  pedestrian = 0;
        #200 $finish;
    end

    initial
        $monitor("t=%0t state(red,green,yellow)=%b%b%b pedestrian=%b",
                  $time, red, green, yellow, pedestrian);
endmodule
