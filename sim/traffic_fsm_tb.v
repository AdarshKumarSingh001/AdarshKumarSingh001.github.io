// ============================================================
// Self-Checking Verification Testbench — Traffic Light FSM
// Simulate: iverilog -o fsm.out traffic_fsm_rtl.v traffic_fsm_tb.v && vvp fsm.out
// View VCD: gtkwave traffic_fsm.vcd
// ============================================================
`timescale 1ns/1ps

module traffic_fsm_tb;
    reg  clk = 0, rst_n = 0, pedestrian = 0;
    wire red, yellow, green;
    integer pass_cnt = 0, fail_cnt = 0;

    traffic_light_fsm dut (
        .clk(clk), .rst_n(rst_n), .pedestrian(pedestrian),
        .red(red), .yellow(yellow), .green(green)
    );

    always #5 clk = ~clk;

    // One-hot lamp safety invariant on every clock edge
    always @(posedge clk) begin
        if (rst_n && (red + green + yellow !== 1)) begin
            $display("FAIL [ONEHOT] t=%0t R=%b G=%b Y=%b", $time, red, green, yellow);
            fail_cnt = fail_cnt + 1;
        end
    end

    task expect_lamp(input exp_r, input exp_g, input exp_y, input [63:0] tag);
        begin
            if ({red, green, yellow} !== {exp_r, exp_g, exp_y}) begin
                $display("FAIL [%s] got RGY=%b%b%b exp=%b%b%b", tag, red, green, yellow, exp_r, exp_g, exp_y);
                fail_cnt = fail_cnt + 1;
            end else begin
                $display("PASS [%s] RGY=%b%b%b", tag, red, green, yellow);
                pass_cnt = pass_cnt + 1;
            end
        end
    endtask

    initial begin
        $dumpfile("traffic_fsm.vcd");
        $dumpvars(0, traffic_fsm_tb);

        rst_n = 0; #12; rst_n = 1;
        #1; expect_lamp(1, 0, 0, "RST_RED ");

        repeat (10) @(posedge clk); #1;
        expect_lamp(0, 1, 0, "TO_GREEN");

        repeat (8) @(posedge clk); #1;
        expect_lamp(0, 0, 1, "TO_YEL  ");

        repeat (3) @(posedge clk); #1;
        expect_lamp(1, 0, 0, "WRAP_RED");

        // Advance into GREEN then assert pedestrian override
        repeat (12) @(posedge clk); #1;
        expect_lamp(0, 1, 0, "MID_GRN ");
        pedestrian = 1;
        @(posedge clk); #1;
        pedestrian = 0;
        expect_lamp(1, 0, 0, "PED_OVRD");

        $display("SUMMARY: %0d checks passed, %0d failed (VCD -> traffic_fsm.vcd)", pass_cnt, fail_cnt);
        if (fail_cnt != 0) $fatal(1, "Traffic FSM verification failed");
        $finish;
    end
endmodule
